"""
pipeline/build_mart.py — ELRI Feature Mart 구축

설계 원칙
  - Spine : trass_monthly (2021-01 ~ 2026-04, 월별 64행)
  - 1행 = 1개월
  - 모든 연간 데이터는 해당 연도의 모든 월에 브로드캐스트
  - year_month가 유일 PK

조인 구조
  ① trass_monthly   (year_month 기준 1:1)  → 전자상거래 월별 금액·건수·비중
  ② customs_agg     (year_month 기준 1:1)  → 중국발 수입 월별 단가·중량·금액
  ③ trass_country_CN(year 기준 M:1)        → 중국 비중·순위 (연도별 브로드캐스트)
  ④ trass_yearly    (year 기준 M:1)        → HS6404 연간 전자상거래 집계
  ⑤ comtrade_Korea  (year 기준 M:1)        → 중국→한국 연간 수출 단가 (미러통계, USD/kg)

파생변수 (ELRI 핵심 피처)
  - unit_price_zscore_3m   : 3개월 롤링 Z-score (단가 이상징후)
  - cnt_per_amt            : 건당 평균 금액 (낮을수록 저가 다건)
  - ecom_cnt_yoy           : 전자상거래 건수 전년 동월 대비 증감률
  - ecom_amt_yoy           : 전자상거래 금액 전년 동월 대비 증감률
  - unit_price_ma3         : 3개월 이동평균 단가
  - unit_price_deviation   : 단가 이탈도 (현재 - MA3) / MA3

출력: data/mart/mart_elri_features.csv
"""

import pandas as pd
import numpy as np
from .utils import CLEAN_DIR, MART_DIR, get_logger, save_csv, quality_report

log = get_logger("build_mart")
OUTPUT = MART_DIR / "mart_elri_features.csv"


# ── 데이터 로드 ───────────────────────────────────────────
def load_clean() -> dict[str, pd.DataFrame]:
    dfs = {}
    for name in ["trass_monthly", "trass_country", "trass_yearly", "customs", "comtrade"]:
        path = CLEAN_DIR / f"{name}_clean.csv"
        dfs[name] = pd.read_csv(path, encoding="utf-8-sig")
        log.info("로드: %-20s %d행", name, len(dfs[name]))
    return dfs


# ── ① Spine: trass_monthly ────────────────────────────────
def prep_spine(df: pd.DataFrame) -> pd.DataFrame:
    return df[[
        "year", "month", "year_month",
        "ecom_amt", "ecom_cnt",
        "ecom_amt_ratio", "ecom_cnt_ratio",
        "tot_amt", "tot_cnt",
    ]].copy()


# ── ② customs 집계 (HS6 → 월별 합산) ────────────────────
def prep_customs(df: pd.DataFrame) -> pd.DataFrame:
    """
    640411·640419·640420 세 HS6를 월별로 합산.
    단가는 가중평균(금액 합 / 중량 합).
    """
    agg = (
        df.groupby("year_month", as_index=False)
          .agg(
              cus_imp_wgt=("imp_wgt", "sum"),
              cus_imp_dlr=("imp_dlr", "sum"),
          )
    )
    agg["cus_unit_price_kg"] = agg.apply(
        lambda r: round(r["cus_imp_dlr"] / r["cus_imp_wgt"], 4)
        if r["cus_imp_wgt"] > 0 else np.nan,
        axis=1,
    )
    # HS6별 단가도 wide로 추가 (품목별 이상단가 탐지용)
    pivot = (
        df.pivot_table(
            index="year_month",
            columns="hs_code",
            values="unit_price_kg",
            aggfunc="mean",
        )
        .reset_index()
        .rename(columns={
            640411: "unit_price_640411",
            640419: "unit_price_640419",
            640420: "unit_price_640420",
        })
    )
    # hs_code가 문자열일 수도 있으므로 컬럼명 str 처리
    pivot.columns = [
        str(c).replace("640411", "unit_price_640411")
              .replace("640419", "unit_price_640419")
              .replace("640420", "unit_price_640420")
        for c in pivot.columns
    ]
    result = agg.merge(pivot, on="year_month", how="left")
    return result


# ── ③ 중국 연간 비중 (trass_country, CN 필터) ────────────
def prep_china_ratio(df: pd.DataFrame) -> pd.DataFrame:
    cn = df[df["country_code"] == "CN"][[
        "year", "rank", "amt", "amt_ratio", "cnt", "cnt_ratio",
    ]].copy()
    cn.columns = [
        "year",
        "cn_rank",        # 중국 순위 (금액 기준)
        "cn_ecom_amt",    # 중국발 전자상거래 금액
        "cn_amt_ratio",   # 중국 비중 (%)
        "cn_ecom_cnt",    # 중국발 전자상거래 건수
        "cn_cnt_ratio",   # 중국 건수 비중 (%)
    ]
    return cn


# ── ④ trass_yearly (연도별 HS6404 집계) ──────────────────
def prep_yearly(df: pd.DataFrame) -> pd.DataFrame:
    return df[[
        "year",
        "ecom_amt_ratio",   # 전체 전자상거래 대비 HS6404 비중
        "ecom_cnt_ratio",
        "tot_amt",          # HS6404 전체 연간 수입금액
    ]].rename(columns={
        "ecom_amt_ratio": "hs6404_ecom_amt_ratio_yr",
        "ecom_cnt_ratio": "hs6404_ecom_cnt_ratio_yr",
        "tot_amt":        "hs6404_tot_amt_yr",
    })


# ── ⑤ Comtrade 한국 단가 (연도별, 미러통계 USD/kg) ──────
def prep_comtrade_korea(df: pd.DataFrame) -> pd.DataFrame:
    kor = df[df["reporter"] == "Korea"][[
        "year", "trade_value", "quantity_kg", "unit_price",
    ]].rename(columns={
        "trade_value":  "kor_import_value",
        "quantity_kg":  "kor_import_qty",
        "unit_price":   "kor_unit_price_yr",   # USD/kg (미러통계)
    })
    return kor


# ── 파생변수 계산 ─────────────────────────────────────────
def add_derived_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.sort_values(["year", "month"]).reset_index(drop=True)

    # ── 단가 롤링 통계 (3개월, customs 합산 단가 기준) ────
    df["unit_price_ma3"] = (
        df["cus_unit_price_kg"]
        .rolling(window=3, min_periods=1)
        .mean()
        .round(4)
    )
    df["unit_price_std3"] = (
        df["cus_unit_price_kg"]
        .rolling(window=3, min_periods=1)
        .std()
        .round(4)
    )
    # Z-score: (현재단가 - MA3) / std3  → |Z| > 2 이면 이상징후
    df["unit_price_zscore_3m"] = (
        (df["cus_unit_price_kg"] - df["unit_price_ma3"])
        / df["unit_price_std3"]
    ).round(4)

    # 단가 이탈도: (현재 - MA3) / MA3 × 100  (%)
    df["unit_price_deviation_pct"] = (
        (df["cus_unit_price_kg"] - df["unit_price_ma3"])
        / df["unit_price_ma3"] * 100
    ).round(2)

    # ── 건당 평균 금액 (전자상거래) ───────────────────────
    # 낮을수록 저가 다건 패턴 → 이상징후
    df["cnt_per_amt"] = (df["ecom_amt"] / df["ecom_cnt"].replace(0, np.nan)).round(2)

    # ── 전년 동월 대비 증감률 (YoY) ──────────────────────
    df["ecom_cnt_yoy"] = (
        df["ecom_cnt"].pct_change(periods=12) * 100
    ).round(2)
    df["ecom_amt_yoy"] = (
        df["ecom_amt"].pct_change(periods=12) * 100
    ).round(2)
    df["cus_imp_dlr_yoy"] = (
        df["cus_imp_dlr"].pct_change(periods=12) * 100
    ).round(2)

    # ── 전월 대비 증감률 (MoM) ────────────────────────────
    df["ecom_cnt_mom"] = (
        df["ecom_cnt"].pct_change(periods=1) * 100
    ).round(2)

    return df


# ── 최종 컬럼 정의 (Supabase 스키마) ─────────────────────
MART_COLS = [
    # ── PK / 시간 ──────────────────────────────────────────
    "year_month",               # PK (TEXT, "2021-01")
    "year",                     # INT
    "month",                    # INT

    # ── 전자상거래 월별 지표 (trass_monthly) ──────────────
    "ecom_amt",                 # BIGINT  전자상거래 수입금액
    "ecom_cnt",                 # BIGINT  전자상거래 건수
    "ecom_amt_ratio",           # FLOAT   금액 비중(%)
    "ecom_cnt_ratio",           # FLOAT   건수 비중(%)
    "tot_amt",                  # BIGINT  전체 수입금액
    "tot_cnt",                  # BIGINT  전체 건수

    # ── 관세청 API 수입 지표 (customs, 중국발 합산) ────────
    "cus_imp_wgt",              # BIGINT  수입중량(kg)
    "cus_imp_dlr",              # BIGINT  수입금액($)
    "cus_unit_price_kg",        # FLOAT   합산 단가($/kg)
    "unit_price_640411",        # FLOAT   HS640411 단가
    "unit_price_640419",        # FLOAT   HS640419 단가
    "unit_price_640420",        # FLOAT   HS640420 단가

    # ── 중국 비중 (trass_country, 연도별 브로드캐스트) ─────
    "cn_rank",                  # INT     중국 순위
    "cn_ecom_amt",              # BIGINT  중국발 전자상거래 금액
    "cn_amt_ratio",             # FLOAT   금액 비중(%)
    "cn_ecom_cnt",              # BIGINT  중국발 건수
    "cn_cnt_ratio",             # FLOAT   건수 비중(%)

    # ── 연간 집계 (trass_yearly, 브로드캐스트) ────────────
    "hs6404_ecom_amt_ratio_yr", # FLOAT   HS6404 전자상거래 비중(연간)
    "hs6404_ecom_cnt_ratio_yr", # FLOAT
    "hs6404_tot_amt_yr",        # BIGINT  HS6404 전체 수입금액(연간)

    # ── Comtrade 미러통계 (중국→한국, 연간 브로드캐스트) ───
    "kor_import_value",         # FLOAT   중국 수출금액(USD)
    "kor_import_qty",           # FLOAT   중량(kg)
    "kor_unit_price_yr",        # FLOAT   연간 단가(USD/kg, 미러통계)

    # ── 파생 피처 (ELRI 이상징후 핵심) ───────────────────
    "unit_price_ma3",           # FLOAT   3개월 이동평균 단가
    "unit_price_zscore_3m",     # FLOAT   Z-score (|>2| = 이상)
    "unit_price_deviation_pct", # FLOAT   단가 이탈도(%)
    "cnt_per_amt",              # FLOAT   건당 평균 금액(낮을수록 저가다건)
    "ecom_cnt_yoy",             # FLOAT   건수 전년 동월 증감률(%)
    "ecom_amt_yoy",             # FLOAT   금액 전년 동월 증감률(%)
    "cus_imp_dlr_yoy",          # FLOAT   수입금액 전년 동월 증감률(%)
    "ecom_cnt_mom",             # FLOAT   건수 전월 대비 증감률(%)
]


# ── 메인 ─────────────────────────────────────────────────
def build() -> pd.DataFrame:
    log.info("Feature Mart 구축 시작")
    dfs = load_clean()

    # 각 소스 전처리
    spine      = prep_spine(dfs["trass_monthly"])
    cus        = prep_customs(dfs["customs"])
    cn_ratio   = prep_china_ratio(dfs["trass_country"])
    yr         = prep_yearly(dfs["trass_yearly"])
    kor_trade  = prep_comtrade_korea(dfs["comtrade"])

    # ── 조인 ──────────────────────────────────────────────
    mart = spine.copy()

    # ② customs (year_month, 1:1)
    mart = mart.merge(cus, on="year_month", how="left")
    log.info("customs 조인 후: %d행", len(mart))

    # ③ 중국 비중 (year, M:1 브로드캐스트)
    mart = mart.merge(cn_ratio, on="year", how="left")
    log.info("china_ratio 조인 후: %d행", len(mart))

    # ④ trass_yearly (year, M:1 브로드캐스트)
    mart = mart.merge(yr, on="year", how="left")
    log.info("trass_yearly 조인 후: %d행", len(mart))

    # ⑤ comtrade Korea (year, M:1 브로드캐스트)
    mart = mart.merge(kor_trade, on="year", how="left")
    log.info("comtrade_korea 조인 후: %d행", len(mart))

    # ── 파생변수 계산 ──────────────────────────────────────
    mart = add_derived_features(mart)

    # ── 컬럼 선택 및 정렬 ─────────────────────────────────
    existing = [c for c in MART_COLS if c in mart.columns]
    missing  = [c for c in MART_COLS if c not in mart.columns]
    if missing:
        log.warning("누락 컬럼 (소스 없음): %s", missing)

    mart = mart[existing].sort_values(["year", "month"]).reset_index(drop=True)

    quality_report(mart, "mart_elri_features")
    save_csv(mart, OUTPUT, "mart")

    # ── 샘플 출력 ──────────────────────────────────────────
    log.info("\n%s", mart[["year_month", "ecom_cnt", "cus_unit_price_kg",
                            "unit_price_zscore_3m", "cnt_per_amt",
                            "cn_amt_ratio", "ecom_cnt_yoy"]].to_string(index=False))
    return mart


if __name__ == "__main__":
    build()
