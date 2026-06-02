"""
pipeline/clean_trass_monthly.py
raw: trass_monthly_6404.csv
문제:
  - API가 월 조회 시 2008~현재 전체 시계열을 반환 → 15,774행 과다
  - year/month는 조회 파라미터 (분석 키 아님)
  - BASE_YEAR/BASE_MON이 실제 데이터 기준 연월
  - BASE_MON null = 연간합계 행
  - 동일 BASE_YEAR/BASE_MON이 여러 조회에서 중복 수집
해결:
  - BASE_MON null 행(연간합계) 제거
  - BASE_YEAR/BASE_MON을 실제 시계열 키로 재설정
  - 2021~2026 범위 필터링
  - PK(base_year, base_month) 기준 dedup
출력: data/clean/trass_monthly_clean.csv
"""

import pandas as pd
from .utils import RAW_DIR, CLEAN_DIR, get_logger, save_csv, quality_report

log = get_logger("trass_monthly")

OUTPUT = CLEAN_DIR / "trass_monthly_clean.csv"
TARGET_YEARS = range(2021, 2027)

# Supabase 최종 컬럼 스키마
FINAL_COLS = [
    "year",              # int  — 실제 연도 (BASE_YEAR 기반)
    "month",             # int  — 실제 월   (BASE_MON 기반)
    "year_month",        # str  — "2021-01" 조인 키
    "ecom_amt",          # int  — 전자상거래 수입금액
    "ecom_cnt",          # int  — 전자상거래 건수
    "ecom_amt_ratio",    # float — 전체 대비 전자상거래 금액 비중 (%)
    "ecom_cnt_ratio",    # float — 전체 대비 전자상거래 건수 비중 (%)
    "tot_amt",           # int  — 전체 수입금액
    "tot_cnt",           # int  — 전체 수입건수
]


def clean() -> pd.DataFrame:
    log.info("trass_monthly 전처리 시작")

    df = pd.read_csv(RAW_DIR / "trass_monthly_6404.csv", encoding="utf-8-sig")
    log.info("원본 로드: %d행", len(df))

    # ── 1. 연간합계 행 제거 (BASE_MON null = 연도 집계 행) ─
    before = len(df)
    df = df[df["BASE_MON"].notna()].copy()
    log.info("연간합계 행 제거: %d건 → %d행", before - len(df), len(df))

    # ── 2. 실제 시계열 키 재설정 ─────────────────────────
    df["year"]  = df["BASE_YEAR"].astype(int)
    df["month"] = df["BASE_MON"].astype(int)

    # ── 3. 2021~2026 범위 필터링 ──────────────────────────
    before = len(df)
    df = df[df["year"].isin(TARGET_YEARS)].copy()
    log.info("2021~2026 필터링: %d행 → %d행", before, len(df))

    # ── 4. PK 기준 dedup (중복 수집 제거) ─────────────────
    pk = ["year", "month"]
    before = len(df)
    df = df.sort_values(pk).drop_duplicates(subset=pk, keep="last")
    log.info("중복 제거: %d건 → %d행", before - len(df), len(df))

    # ── 5. year_month 조인 키 ─────────────────────────────
    df["year_month"] = (
        df["year"].astype(str) + "-" + df["month"].astype(str).str.zfill(2)
    )

    # ── 6. 컬럼 재매핑 (snake_case 표준화) ───────────────
    df = df.rename(columns={
        "ECOM_AMT":       "ecom_amt",
        "ECOM_CNT":       "ecom_cnt",
        "ECOM_AMT_RATIO": "ecom_amt_ratio",
        "ECOM_CNT_RATIO": "ecom_cnt_ratio",
        "TOT_AMT":        "tot_amt",
        "TOT_CNT":        "tot_cnt",
    })

    # ── 7. 타입 정리 ───────────────────────────────────────
    for col in ("ecom_amt", "ecom_cnt", "tot_amt", "tot_cnt"):
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int)
    for col in ("ecom_amt_ratio", "ecom_cnt_ratio"):
        df[col] = pd.to_numeric(df[col], errors="coerce")

    # ── 8. 정렬 및 컬럼 선택 ──────────────────────────────
    df_clean = (
        df[FINAL_COLS]
        .sort_values(["year", "month"])
        .reset_index(drop=True)
    )

    quality_report(df_clean, "trass_monthly_clean")
    save_csv(df_clean, OUTPUT, "trass_monthly")
    return df_clean


if __name__ == "__main__":
    clean()
