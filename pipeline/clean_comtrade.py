"""
pipeline/clean_comtrade.py
raw: comtrade_china_export.csv  (중국 수출 미러통계, reporter=China)
출력: data/clean/comtrade_clean.csv

변경 이력
  - 구버전: comtrade_hs6404.csv (수입 측, USD/쌍) 사용
  - 현버전: comtrade_china_export.csv (중국 수출 미러통계, USD/kg) 사용
    · partner(한국·미국·일본)를 reporter로 재명명
    · 단가 기준: unit_price_kg (USD/kg) → unit_price 로 출력
    · V5(global_price_gap)에서 cus_unit_price_kg(USD/kg)와 단위 일치
"""

import pandas as pd
from .utils import RAW_DIR, CLEAN_DIR, get_logger, save_csv, quality_report

log = get_logger("comtrade")

OUTPUT = CLEAN_DIR / "comtrade_clean.csv"

# 비교 대상국 (중국의 수출 상대국)
TARGET_PARTNERS = {"Korea", "USA", "Japan"}

# 파트너명 표준화 (CSV 상 표기 → 표준명)
PARTNER_MAP = {
    "Korea":  "Korea",
    "USA":    "USA",
    "Japan":  "Japan",
    "한국":   "Korea",
    "미국":   "USA",
    "일본":   "Japan",
}

FINAL_COLS = [
    "year",           # int  — 연도
    "reporter",       # str  — 수출 상대국 (한국·미국·일본)
    "reporter_code",  # int  — UN M49 코드
    "trade_value",    # float — 수출금액 (USD)
    "quantity_kg",    # float — 중량 (kg)
    "unit_price",     # float — USD/kg (미러통계 기준)
]


def clean() -> pd.DataFrame:
    log.info("comtrade 미러통계 전처리 시작 (중국 수출 기준)")

    df = pd.read_csv(RAW_DIR / "comtrade_china_export.csv", encoding="utf-8-sig")
    log.info("원본 로드: %d행", len(df))

    # ── 1. 대상국 필터 ────────────────────────────────────
    df["partner"] = df["partner"].replace(PARTNER_MAP)
    df = df[df["partner"].isin(TARGET_PARTNERS)].copy()
    log.info("한국·미국·일본 필터 후: %d행", len(df))

    # ── 2. 필요 컬럼만 먼저 추출 후 rename (중복 컬럼 방지) ──
    # CSV의 reporter 컬럼(=China)은 버리고 partner(=한국 등)를 reporter로 재명명
    df_clean = df[["year", "partner", "partner_code",
                   "trade_value", "net_wgt_kg", "unit_price_kg"]].copy()
    df_clean = df_clean.rename(columns={
        "partner":       "reporter",
        "partner_code":  "reporter_code",
        "net_wgt_kg":    "quantity_kg",
        "unit_price_kg": "unit_price",
    })

    # ── 4. 타입 정리 ──────────────────────────────────────
    df_clean["year"]         = df_clean["year"].astype(int)
    df_clean["reporter_code"] = df_clean["reporter_code"].astype(int)

    # ── 5. 정렬 및 dedup ──────────────────────────────────
    df_clean = (
        df_clean
        .drop_duplicates(subset=["year", "reporter"])
        .sort_values(["year", "reporter"])
        .reset_index(drop=True)
    )

    quality_report(df_clean, "comtrade_clean")
    save_csv(df_clean, OUTPUT, "comtrade")
    return df_clean


if __name__ == "__main__":
    clean()
