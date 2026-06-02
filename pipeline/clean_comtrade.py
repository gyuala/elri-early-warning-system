"""
pipeline/clean_comtrade.py
raw: comtrade_hs6404.csv
문제: Germany 데이터가 HS 10단위 세분류 수준으로 수집 → 완전중복 54%
해결: HS 4단위 기준 groupby 합산 → PK(year, reporter, partner, hs_code) dedup
출력: data/clean/comtrade_clean.csv
"""

import pandas as pd
from .utils import RAW_DIR, CLEAN_DIR, get_logger, save_csv, quality_report

log = get_logger("comtrade")

OUTPUT = CLEAN_DIR / "comtrade_clean.csv"

# Supabase 최종 컬럼 스키마
FINAL_COLS = [
    "year",           # int  — 연도
    "reporter",       # str  — 보고국명 (표준화)
    "reporter_code",  # int  — UN M49 코드
    "partner",        # str  — 파트너국명
    "partner_code",   # int  — UN M49 코드
    "hs_code",        # str  — HS 4단위
    "flow",           # str  — Import 고정
    "trade_value",    # float — 수입금액 (USD)
    "quantity",       # float — 수량 (쌍)
    "quantity_unit",  # str   — 단위 코드
    "unit_price",     # float — trade_value / quantity (USD/쌍)
]

# 보고국명 표준화 맵 (API 반환값 → 표준명)
REPORTER_MAP = {
    "Rep. of Korea": "Korea",
    "USA":           "USA",
    "Germany":       "Germany",
    "Japan":         "Japan",
}


def clean() -> pd.DataFrame:
    log.info("comtrade 전처리 시작")

    df = pd.read_csv(RAW_DIR / "comtrade_hs6404.csv", encoding="utf-8-sig")
    log.info("원본 로드: %d행", len(df))

    # ── 1. hs_code 4단위 문자열 정규화 ────────────────────
    df["hs_code"] = df["hs_code"].astype(str).str[:4].str.zfill(4)

    # ── 2. reporter 표준화 ─────────────────────────────────
    df["reporter"] = df["reporter"].replace(REPORTER_MAP)

    # ── 3. Germany HS 10단위 집계 → HS 4단위 합산 ─────────
    # trade_value, quantity는 합산 / unit_price는 재계산
    agg_key = ["year", "reporter", "reporter_code",
               "partner", "partner_code", "hs_code", "flow", "quantity_unit"]

    df_agg = (
        df.groupby(agg_key, as_index=False)
          .agg(trade_value=("trade_value", "sum"),
               quantity=("quantity",    "sum"))
    )
    log.info("HS 4단위 집계 후: %d행 (원본 %d행 → %.1f%% 감소)",
             len(df_agg), len(df), (1 - len(df_agg) / len(df)) * 100)

    # ── 4. unit_price 재계산 ──────────────────────────────
    df_agg["unit_price"] = df_agg.apply(
        lambda r: round(r["trade_value"] / r["quantity"], 4)
        if r["quantity"] > 0 else None,
        axis=1,
    )

    # ── 5. PK 기준 최종 dedup (안전장치) ──────────────────
    pk = ["year", "reporter", "partner", "hs_code", "flow"]
    before = len(df_agg)
    df_agg = df_agg.drop_duplicates(subset=pk)
    if len(df_agg) < before:
        log.warning("PK 중복 추가 제거: %d건", before - len(df_agg))

    # ── 6. 타입 정리 ───────────────────────────────────────
    df_agg["year"]         = df_agg["year"].astype(int)
    df_agg["reporter_code"] = df_agg["reporter_code"].astype(int)
    df_agg["partner_code"]  = df_agg["partner_code"].astype(int)

    # ── 7. 정렬 및 컬럼 선택 ──────────────────────────────
    df_clean = df_agg[FINAL_COLS].sort_values(["year", "reporter"]).reset_index(drop=True)

    quality_report(df_clean, "comtrade_clean")
    save_csv(df_clean, OUTPUT, "comtrade")
    return df_clean


if __name__ == "__main__":
    clean()
