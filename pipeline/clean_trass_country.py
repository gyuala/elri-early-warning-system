"""
pipeline/clean_trass_country.py
raw: trass_country_6404.csv
문제: NATN_CD null 4건 (나미비아 "NA"가 NaN으로 파싱됨)
해결: NATN_CD_NM 기반 복원 / snake_case 표준화
출력: data/clean/trass_country_clean.csv
"""

import pandas as pd
from .utils import RAW_DIR, CLEAN_DIR, get_logger, save_csv, quality_report

log = get_logger("trass_country")

OUTPUT = CLEAN_DIR / "trass_country_clean.csv"

# 국가명 → ISO코드 복원 맵 (NATN_CD가 null인 케이스)
COUNTRY_CODE_FIX = {
    "나미비아": "NA",
}

# Supabase 최종 컬럼 스키마
FINAL_COLS = [
    "year",           # int   — 연도
    "rank",           # int   — 순위 (금액 기준)
    "country_code",   # str   — ISO 국가코드
    "country_name",   # str   — 한국어 국가명
    "amt",            # int   — 전자상거래 수입금액 ($)
    "amt_ratio",      # float — 금액 비중 (%)
    "cnt",            # int   — 건수
    "cnt_ratio",      # float — 건수 비중 (%)
    "tot_amt",        # int   — 전체 수입금액 합계
    "tot_cnt",        # int   — 전체 건수 합계
]


def clean() -> pd.DataFrame:
    log.info("trass_country 전처리 시작")

    # na_values=[] 로 "NA" 문자열을 NaN 변환 방지
    df = pd.read_csv(
        RAW_DIR / "trass_country_6404.csv",
        encoding="utf-8-sig",
        keep_default_na=False,   # "NA" → 문자열 유지
        na_values=[""],          # 빈 문자열만 NaN
    )
    log.info("원본 로드: %d행", len(df))

    # ── 1. NATN_CD null 복원 ──────────────────────────────
    null_mask = df["NATN_CD"].isna() | (df["NATN_CD"] == "")
    for name, code in COUNTRY_CODE_FIX.items():
        fix_mask = null_mask & (df["NATN_CD_NM"] == name)
        df.loc[fix_mask, "NATN_CD"] = code
        if fix_mask.sum():
            log.info("NATN_CD 복원: '%s' → '%s' (%d건)", name, code, fix_mask.sum())

    # ── 2. 컬럼 재매핑 ────────────────────────────────────
    df = df.rename(columns={
        "SEQNO":      "rank",
        "NATN_CD":    "country_code",
        "NATN_CD_NM": "country_name",
        "AMT":        "amt",
        "AMT_RATIO":  "amt_ratio",
        "CNT":        "cnt",
        "CNT_RATIO":  "cnt_ratio",
        "TOT_AMT":    "tot_amt",
        "TOT_CNT":    "tot_cnt",
    })

    # ── 3. 타입 정리 ───────────────────────────────────────
    df["year"] = df["year"].astype(int)
    df["rank"] = df["rank"].astype(int)
    for col in ("amt", "cnt", "tot_amt", "tot_cnt"):
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int)
    for col in ("amt_ratio", "cnt_ratio"):
        df[col] = pd.to_numeric(df[col], errors="coerce")

    # ── 4. 정렬 및 컬럼 선택 ──────────────────────────────
    df_clean = (
        df[FINAL_COLS]
        .sort_values(["year", "rank"])
        .reset_index(drop=True)
    )

    quality_report(df_clean, "trass_country_clean")
    save_csv(df_clean, OUTPUT, "trass_country")
    return df_clean


if __name__ == "__main__":
    clean()
