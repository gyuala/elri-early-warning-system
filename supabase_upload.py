"""
ELRI Sentinel — Supabase 데이터 적재 스크립트

실행 전:
    pip install supabase pandas python-dotenv

실행:
    python supabase_upload.py

업로드 순서:
    ① elri_monthly  (mart_elri_features + elri_scores 병합, 64행)
    ② country_share (trass_country_clean, 516행)
    ③ intl_price    (comtrade_china_export — 중국→한국/미국/일본, USD/kg, 12행)
"""

import os
import math
import logging
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from supabase import create_client, Client

# ── 로깅 ──────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)

# ── 환경변수 ───────────────────────────────────────────────
load_dotenv()
SUPABASE_URL = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_SECRET_KEY", "").strip()

if not SUPABASE_URL or not SUPABASE_KEY:
    raise EnvironmentError(
        ".env 파일에 NEXT_PUBLIC_SUPABASE_URL 또는 SUPABASE_SECRET_KEY 가 없습니다."
    )

# ── 경로 ──────────────────────────────────────────────────
ROOT      = Path(__file__).parent
CLEAN_DIR = ROOT / "data" / "clean"
MART_DIR  = ROOT / "data" / "mart"
RAW_DIR   = ROOT / "data" / "raw"


# ── NaN 처리 (Supabase JSON에서 NaN 불허) ─────────────────
def clean_nan(records: list[dict]) -> list[dict]:
    cleaned = []
    for row in records:
        clean_row = {}
        for k, v in row.items():
            if isinstance(v, float) and math.isnan(v):
                clean_row[k] = None
            else:
                clean_row[k] = v
        cleaned.append(clean_row)
    return cleaned


# ── 배치 upsert (한 번에 500행씩) ─────────────────────────
def upsert_batch(sb: Client, table: str, records: list[dict],
                 conflict: str, batch_size: int = 500) -> None:
    total = len(records)
    for i in range(0, total, batch_size):
        chunk = records[i : i + batch_size]
        sb.table(table).upsert(chunk, on_conflict=conflict).execute()
        log.info("  [%s] %d / %d행 업로드", table, min(i + batch_size, total), total)
    log.info("  [%s] 완료 — 총 %d행", table, total)


# ── ① elri_monthly ────────────────────────────────────────
def upload_elri_monthly(sb: Client) -> None:
    log.info("── ① elri_monthly 업로드 ──")

    mart  = pd.read_csv(MART_DIR / "mart_elri_features.csv", encoding="utf-8-sig")
    score = pd.read_csv(MART_DIR / "elri_scores.csv",       encoding="utf-8-sig")

    # 필요한 컬럼만 mart에서 추출
    mart_cols = [
        "year_month", "year", "month",
        "ecom_amt", "ecom_cnt", "ecom_amt_ratio", "ecom_cnt_ratio",
        "tot_amt", "tot_cnt",
        "cn_rank", "cn_amt_ratio", "cn_cnt_ratio",
        "cus_unit_price_kg", "unit_price_ma3", "unit_price_zscore_3m",
        "unit_price_deviation_pct", "cnt_per_amt",
        "ecom_cnt_yoy", "ecom_amt_yoy", "cus_imp_dlr_yoy",
    ]
    score_cols = [
        "year_month",
        "elri", "alert_level", "alert_color",
        "contrib_china_share", "contrib_count_growth",
        "contrib_low_price_pressure", "contrib_unit_price_drop",
        "contrib_global_price_gap",
    ]

    mart_sub  = mart[[c for c in mart_cols  if c in mart.columns]]
    score_sub = score[[c for c in score_cols if c in score.columns]]

    df = mart_sub.merge(score_sub, on="year_month", how="left")
    df = df.sort_values(["year", "month"]).reset_index(drop=True)

    records = clean_nan(df.to_dict("records"))
    upsert_batch(sb, "elri_monthly", records, conflict="year_month")


# ── ② country_share ───────────────────────────────────────
def upload_country_share(sb: Client) -> None:
    log.info("── ② country_share 업로드 ──")

    # keep_default_na=False: "NA"(나미비아 ISO코드)가 NaN으로 변환되는 것 방지
    df = pd.read_csv(
        CLEAN_DIR / "trass_country_clean.csv",
        encoding="utf-8-sig",
        keep_default_na=False,
        na_values=[""],
    )
    # 그래도 혹시 남아있는 null 행 제거 (country_code NOT NULL 제약 조건)
    df = df[df["country_code"].notna() & (df["country_code"] != "")]
    df = df.sort_values(["year", "rank"]).reset_index(drop=True)

    records = clean_nan(df.to_dict("records"))
    upsert_batch(sb, "country_share", records, conflict="year,country_code")


# ── ③ intl_price (중국 수출 미러통계 USD/kg) ──────────────
def upload_intl_price(sb: Client) -> None:
    log.info("── ③ intl_price 업로드 (중국 수출 미러통계, USD/kg) ──")

    raw = pd.read_csv(RAW_DIR / "comtrade_china_export.csv", encoding="utf-8-sig")

    # 필요한 원본 컬럼만 먼저 추출 후 rename (중복 컬럼 방지)
    df = raw[["year", "partner", "partner_code", "trade_value", "quantity", "unit_price_kg"]].copy()
    df = df.rename(columns={
        "partner":       "reporter",
        "partner_code":  "reporter_code",
        "unit_price_kg": "unit_price",
    })

    # 한국·미국·일본만 (독일 없음)
    target = {"Korea", "USA", "Japan", "한국", "미국", "일본"}
    df = df[df["reporter"].isin(target)].sort_values(["year", "reporter"])

    records = clean_nan(df.to_dict("records"))
    upsert_batch(sb, "intl_price", records, conflict="year,reporter")


# ── 메인 ──────────────────────────────────────────────────
if __name__ == "__main__":
    log.info("Supabase 연결: %s", SUPABASE_URL)
    sb: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

    upload_elri_monthly(sb)
    upload_country_share(sb)
    upload_intl_price(sb)

    log.info("══ 전체 업로드 완료 ══")
    log.info("Supabase 대시보드에서 테이블을 확인하세요.")
    log.info("Table Editor: %s", SUPABASE_URL.replace(".supabase.co", ".supabase.co/project/_/editor"))
