"""
pipeline/clean_trass_yearly.py
raw: trass_yearly_6404.csv
문제: 파싱 오류 컬럼 2개 (품목명 내 특수문자가 컬럼명으로 잘못 파싱)
해결: 오류 컬럼 제거 / 불필요 텍스트 컬럼 정리 / snake_case 표준화
출력: data/clean/trass_yearly_clean.csv
"""

import pandas as pd
from .utils import RAW_DIR, CLEAN_DIR, get_logger, save_csv, quality_report

log = get_logger("trass_yearly")

OUTPUT = CLEAN_DIR / "trass_yearly_clean.csv"

# Supabase 최종 컬럼 스키마
FINAL_COLS = [
    "year",           # int   — 연도 (2021~2026)
    "hs_code",        # str   — HS 코드 (6404 고정)
    "ecom_amt",       # int   — 전자상거래 수입금액 ($)
    "ecom_cnt",       # int   — 전자상거래 건수
    "ecom_amt_ratio", # float — 전체 대비 전자상거래 금액 비중 (%)
    "ecom_cnt_ratio", # float — 전체 대비 전자상거래 건수 비중 (%)
    "tot_amt",        # int   — 전체 수입금액 ($)
    "tot_cnt",        # int   — 전체 건수 (TOT_CNT: 해당 HS코드 순위, 여기선 1)
]


def clean() -> pd.DataFrame:
    log.info("trass_yearly 전처리 시작")

    df = pd.read_csv(RAW_DIR / "trass_yearly_6404.csv", encoding="utf-8-sig")
    log.info("원본 로드: %d행 × %d열", *df.shape)

    # ── 1. 파싱 오류 컬럼 제거 ────────────────────────────
    # 품목명의 ']' 문자가 컬럼명으로 잘못 파싱된 2개 컬럼 제거
    garbage_cols = [c for c in df.columns if "갑피" in c]
    log.info("파싱 오류 컬럼 제거: %s", garbage_cols)
    df = df.drop(columns=garbage_cols)

    # ── 2. 불필요 컬럼 제거 ───────────────────────────────
    # AMT_HS_CD_NM: 장문 품목명, SEQNO/SEQ: 순위(항상 1), CNT_HS_CD_NM: 중복
    drop_cols = [c for c in ["AMT_HS_CD_NM", "CNT_HS_CD_NM", "SEQNO", "SEQ"] if c in df.columns]
    df = df.drop(columns=drop_cols)

    # ── 3. 컬럼 재매핑 ────────────────────────────────────
    df = df.rename(columns={
        "AMT":           "ecom_amt",
        "CNT":           "ecom_cnt",
        "AMT_RATIO":     "ecom_amt_ratio",
        "CNT_RATIO":     "ecom_cnt_ratio",
        "TOT_AMT_OF_DLR": "tot_amt",
        "TOT_CNT":       "tot_cnt",
        "AMT_HS_CD":     "hs_code",
    })

    # ── 4. hs_code 문자열 정규화 ──────────────────────────
    if "hs_code" in df.columns:
        df["hs_code"] = df["hs_code"].astype(str).str.zfill(4)

    # ── 5. 타입 정리 ───────────────────────────────────────
    df["year"] = df["year"].astype(int)
    for col in ("ecom_amt", "ecom_cnt", "tot_amt"):
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int)
    for col in ("ecom_amt_ratio", "ecom_cnt_ratio"):
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

    # ── 6. 존재하는 컬럼만 선택 ───────────────────────────
    cols = [c for c in FINAL_COLS if c in df.columns]
    df_clean = df[cols].sort_values("year").reset_index(drop=True)

    quality_report(df_clean, "trass_yearly_clean")
    save_csv(df_clean, OUTPUT, "trass_yearly")
    return df_clean


if __name__ == "__main__":
    clean()
