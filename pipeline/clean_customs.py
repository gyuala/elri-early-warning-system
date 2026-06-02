"""
pipeline/clean_customs.py
raw: customs_general_6404.csv
문제: 총계행 6개 포함 / period가 "2021.01" 문자열 형식
해결: 총계행 제거 / year·month 컬럼 분리 / hs_code "-" 행 제거
출력: data/clean/customs_clean.csv
"""

import pandas as pd
from .utils import RAW_DIR, CLEAN_DIR, get_logger, save_csv, quality_report

log = get_logger("customs")

OUTPUT = CLEAN_DIR / "customs_clean.csv"

# Supabase 최종 컬럼 스키마
FINAL_COLS = [
    "year",               # int  — 연도
    "month",              # int  — 월 (1~12)
    "year_month",         # str  — "2021-01" 형식 (시계열 조인 키)
    "country_name",       # str  — 국가명 (중국)
    "hs_code",            # str  — HS 6단위 (640411·640419·640420)
    "imp_wgt",            # int  — 수입중량 (kg)
    "imp_dlr",            # int  — 수입금액 ($)
    "unit_price_kg",      # float — imp_dlr / imp_wgt ($/kg) — 이상단가 탐지 핵심
]


def clean() -> pd.DataFrame:
    log.info("customs 전처리 시작")

    df = pd.read_csv(RAW_DIR / "customs_general_6404.csv", encoding="utf-8-sig")
    log.info("원본 로드: %d행", len(df))

    # ── 1. 총계행 제거 (period="총계" 또는 hs_code="-") ────
    mask_total = (df["period"] == "총계") | (df["hs_code"] == "-")
    log.info("총계행 제거: %d건", mask_total.sum())
    df = df[~mask_total].copy()

    # ── 2. period 파싱 → year, month ──────────────────────
    # "2021.01" → year=2021, month=1
    split = df["period"].str.split(".", expand=True)
    df["year"]  = split[0].astype(int)
    df["month"] = split[1].astype(int)

    # ── 3. year_month 조인 키 생성 ────────────────────────
    # 타 데이터와 JOIN 시 공통 키로 사용
    df["year_month"] = df["year"].astype(str) + "-" + df["month"].astype(str).str.zfill(2)

    # ── 4. hs_code 문자열 정규화 ──────────────────────────
    df["hs_code"] = df["hs_code"].astype(str).str.strip()

    # ── 5. unit_price_kg 재계산 (파생변수 명칭 통일) ───────
    df["unit_price_kg"] = df.apply(
        lambda r: round(r["imp_dlr"] / r["imp_wgt"], 4)
        if r["imp_wgt"] > 0 else None,
        axis=1,
    )

    # ── 6. 정렬 및 컬럼 선택 ──────────────────────────────
    df_clean = (
        df[FINAL_COLS]
        .sort_values(["year", "month", "hs_code"])
        .reset_index(drop=True)
    )

    quality_report(df_clean, "customs_clean")
    save_csv(df_clean, OUTPUT, "customs")
    return df_clean


if __name__ == "__main__":
    clean()
