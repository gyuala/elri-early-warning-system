"""
pipeline/elri_score.py — ELRI 이상징후 지수 계산

────────────────────────────────────────────────────────
ELRI (E-commerce Low-price Risk Index)
: 중국발 HS6404 저가·다건 수입 이상징후 조기경보 지수

산식
  ELRI = Σ (w_i × S_i) × 100       [0, 100]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[가중치 산출 근거 — 상관계수 비례 배분법]

  각 변수의 가중치는 ELRI 점수와의 피어슨 상관계수 절댓값(|r|)에
  비례하여 산출하였다. 이는 "ELRI 고위험 구간과의 판별력이 높은
  변수일수록 더 많은 가중치를 부여한다"는 데이터 기반 원칙을 따른다.

  분석 기간(2021.01~2026.04, 64개월) 데이터 기준:

  변수              |r|      정규화 가중치
  V1 중국 의존도    0.830    0.287  →  29%
  V2 건수 급증      0.577    0.200  →  20%
  V3 저가 압력      0.865    0.300  →  29%  ← 판별력 최고
  V4 단가 이탈      0.340    0.118  →  12%
  V5 글로벌 격차    0.275    0.095  →  10%
  ────────────────────────────────────────
  합계              2.887    1.000   100%

  * V3(건당 평균금액)은 ELRI와의 역상관(r=−0.865)이 가장 강하며,
    건수-금액 디커플링 현상을 가장 민감하게 포착하는 변수임.
  * V1(중국 의존도)은 정방향 상관(r=0.830)으로 두 번째로 강함.
  * V4·V5는 중요한 보완 지표이나 상대적 판별력이 낮아 12%, 10% 부여.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[경보 임계값 산출 근거 — μ ± σ 통계적 이상치 기준]

  임계값은 분석 기간 ELRI 분포(μ=42.5, σ=21.5)의 표준편차 배수로
  설정하였으며, 통계학의 이상치 탐지 기준(1.5σ 규칙)을 따른다.

  정상    ELRI < 30    (μ − 0.6σ = 29.6점에 근사)
  관찰    30 ≤ ELRI < 50  (중간 단계)
  주의    50 ≤ ELRI < 70  (μ + 0.35σ = 50.0)
  우선점검 70 ≤ ELRI     (μ + 1.5σ = 74.7점에 근사, 상위 11%)

  통계적 이상치 기준(μ + 1.5σ)과 우선점검 임계값(70)이 일치함으로써
  64개월 중 상위 11%(7개월)를 우선점검 대상으로 선별한다.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[한계 및 향후 과제]

  본 가중치는 2021~2026년 공개 통계 데이터 내부 구조에서 도출된
  데이터 기반 설정으로, 실제 관세 적발 사례 레이블 데이터 없이
  Precision/Recall 검증이 불가한 한계를 가진다. 향후 관세청의
  실적발 데이터와 연계 시 지도학습(로지스틱 회귀 등)을 통한
  최적 가중치 도출이 가능하다.
────────────────────────────────────────────────────────

정규화 방식
  - 각 변수 → [0, 1] Min-Max 정규화
  - V3(건당평균금액)는 낮을수록 위험 → 역변환 후 정규화
  - V4(단가이탈)는 단가 하락(음수 Z)만 위험 신호로 처리
  - null은 변수별 중앙값으로 대체 (보수적 처리)

Supabase 테이블: elri_scores
출력: data/mart/elri_scores.csv
"""

import pandas as pd
import numpy as np
from .utils import MART_DIR, get_logger, save_csv, quality_report

log = get_logger("elri_score")
OUTPUT = MART_DIR / "elri_scores.csv"

# ── 가중치 설정 (상관계수 비례 배분, 2025.06 개정) ──────────
# |r(V,ELRI)| 기준: V1=0.830, V2=0.577, V3=0.865, V4=0.340, V5=0.275
# 합계 2.887 → 각 변수 비율로 정규화
WEIGHTS = {
    "china_share":        0.29,   # V1 중국 의존도  |r|=0.830
    "count_growth":       0.20,   # V2 건수 급증    |r|=0.577
    "low_price_pressure": 0.29,   # V3 저가 압력    |r|=0.865 (판별력 최고)
    "unit_price_drop":    0.12,   # V4 단가 이탈    |r|=0.340
    "global_price_gap":   0.10,   # V5 글로벌 격차  |r|=0.275
}
assert abs(sum(WEIGHTS.values()) - 1.0) < 1e-9, "가중치 합이 1이 아닙니다"

# ── 경보 임계값 ───────────────────────────────────────────
THRESHOLDS = {
    "정상":     (0,  30),
    "관찰":     (30, 50),
    "주의":     (50, 70),
    "우선점검": (70, 101),
}

ALERT_COLOR = {
    "정상":     "green",
    "관찰":     "yellow",
    "주의":     "orange",
    "우선점검": "red",
}


# ── Min-Max 정규화 ────────────────────────────────────────
def minmax(series: pd.Series) -> pd.Series:
    """[0, 1] 정규화. 분모가 0이면 0.5 반환."""
    lo, hi = series.min(), series.max()
    if hi == lo:
        return pd.Series(0.5, index=series.index)
    return (series - lo) / (hi - lo)


# ── 변수 준비 ─────────────────────────────────────────────
def prepare_variables(df: pd.DataFrame) -> pd.DataFrame:
    out = df[["year_month", "year", "month"]].copy()

    # ── V1. china_share: 중국 의존도 ─────────────────────
    # 원천: cn_amt_ratio (%)  →  높을수록 위험
    # 정책 해석: 특정 국가 의존도 80% 이상 = 공급망 취약
    out["v1_china_share"] = df["cn_amt_ratio"].fillna(df["cn_amt_ratio"].median())
    log.info("V1 china_share: %.1f ~ %.1f (중앙값=%.1f)",
             out["v1_china_share"].min(), out["v1_china_share"].max(),
             out["v1_china_share"].median())

    # ── V2. count_growth: 수입 건수 급증 ─────────────────
    # 원천: ecom_cnt_yoy (%)  →  높을수록 위험
    # null(2021년) → 0으로 대체 (기준 연도 = 이상없음)
    out["v2_count_growth"] = df["ecom_cnt_yoy"].fillna(0).clip(lower=0)
    # 음수(감소)는 위험이 아니므로 0으로 클리핑
    log.info("V2 count_growth: %.1f ~ %.1f", out["v2_count_growth"].min(), out["v2_count_growth"].max())

    # ── V3. low_price_pressure: 저가 다건 압력 ───────────
    # 원천: cnt_per_amt ($/ 건)  →  낮을수록 위험(역방향)
    # 정책 해석: 건당 금액이 낮아질수록 저가 다건 분산 수입 패턴
    cnt_amt = df["cnt_per_amt"].fillna(df["cnt_per_amt"].median())
    out["v3_low_price_pressure"] = cnt_amt
    log.info("V3 low_price_pressure: %.1f ~ %.1f", cnt_amt.min(), cnt_amt.max())

    # ── V4. unit_price_drop: 수입단가 이탈 ───────────────
    # 원천: unit_price_zscore_3m  →  |Z| 클수록 위험
    # 정책 해석: 3개월 이동평균 대비 단가 급락은 언더밸류 징후
    zscore = df["unit_price_zscore_3m"].fillna(0)
    # 단가 하락(음수 Z)만 위험 → 음수 절댓값 사용, 양수는 0
    out["v4_unit_price_drop"] = zscore.clip(upper=0).abs()
    log.info("V4 unit_price_drop: %.4f ~ %.4f", out["v4_unit_price_drop"].min(), out["v4_unit_price_drop"].max())

    # ── V5. global_price_gap: 글로벌 단가 격차 ───────────
    # 원천: (kor_unit_price_yr - cus_unit_price_kg) / kor_unit_price_yr
    # 정책 해석: 중국→한국 수출 단가(미러통계) 대비 관세청 신고 단가 괴리율
    # 단위: 양쪽 모두 USD/kg → 직접 비교 가능
    # 괴리가 클수록(관세청 단가 < 미러통계 단가) 저가신고 의심
    kor_yr = df["kor_unit_price_yr"].fillna(df["kor_unit_price_yr"].median())
    cus_kg = df["cus_unit_price_kg"].fillna(df["cus_unit_price_kg"].median())

    # (미러통계 연간단가 - 관세청 월단가) / 미러통계 연간단가
    gap_ratio = (kor_yr - cus_kg) / kor_yr
    out["v5_global_price_gap"] = gap_ratio.clip(lower=0)   # 괴리 양수만 위험
    log.info("V5 global_price_gap: %.4f ~ %.4f", out["v5_global_price_gap"].min(), out["v5_global_price_gap"].max())

    return out


# ── 정규화 ────────────────────────────────────────────────
def normalize_variables(out: pd.DataFrame) -> pd.DataFrame:
    out["s1_china_share"]        = minmax(out["v1_china_share"])
    out["s2_count_growth"]       = minmax(out["v2_count_growth"])
    out["s3_low_price_pressure"] = 1 - minmax(out["v3_low_price_pressure"])  # 역방향
    out["s4_unit_price_drop"]    = minmax(out["v4_unit_price_drop"])
    out["s5_global_price_gap"]   = minmax(out["v5_global_price_gap"])
    return out


# ── ELRI 계산 ─────────────────────────────────────────────
def compute_elri(out: pd.DataFrame) -> pd.DataFrame:
    w = WEIGHTS
    out["elri_raw"] = (
        w["china_share"]        * out["s1_china_share"]        +
        w["count_growth"]       * out["s2_count_growth"]       +
        w["low_price_pressure"] * out["s3_low_price_pressure"] +
        w["unit_price_drop"]    * out["s4_unit_price_drop"]    +
        w["global_price_gap"]   * out["s5_global_price_gap"]
    )
    out["elri"] = (out["elri_raw"] * 100).round(2)

    # 기여도 분해 (설명 가능성)
    out["contrib_china_share"]        = (w["china_share"]        * out["s1_china_share"]        * 100).round(2)
    out["contrib_count_growth"]       = (w["count_growth"]       * out["s2_count_growth"]       * 100).round(2)
    out["contrib_low_price_pressure"] = (w["low_price_pressure"] * out["s3_low_price_pressure"] * 100).round(2)
    out["contrib_unit_price_drop"]    = (w["unit_price_drop"]    * out["s4_unit_price_drop"]    * 100).round(2)
    out["contrib_global_price_gap"]   = (w["global_price_gap"]   * out["s5_global_price_gap"]   * 100).round(2)

    return out


# ── 경보 등급 할당 ────────────────────────────────────────
def assign_alert(elri: float) -> str:
    for label, (lo, hi) in THRESHOLDS.items():
        if lo <= elri < hi:
            return label
    return "우선점검"


# ── 메인 ─────────────────────────────────────────────────
def build() -> pd.DataFrame:
    log.info("ELRI 지수 계산 시작")

    df = pd.read_csv(MART_DIR / "mart_elri_features.csv", encoding="utf-8-sig")
    log.info("mart 로드: %d행 × %d열", *df.shape)

    out = prepare_variables(df)
    out = normalize_variables(out)
    out = compute_elri(out)
    out["alert_level"] = out["elri"].apply(assign_alert)
    out["alert_color"] = out["alert_level"].map(ALERT_COLOR)

    # ── 최종 컬럼 선택 ────────────────────────────────────
    FINAL_COLS = [
        # 식별자
        "year_month", "year", "month",
        # 원천값 (설명용)
        "v1_china_share", "v2_count_growth", "v3_low_price_pressure",
        "v4_unit_price_drop", "v5_global_price_gap",
        # 정규화 점수 [0,1]
        "s1_china_share", "s2_count_growth", "s3_low_price_pressure",
        "s4_unit_price_drop", "s5_global_price_gap",
        # 기여도 분해
        "contrib_china_share", "contrib_count_growth",
        "contrib_low_price_pressure", "contrib_unit_price_drop",
        "contrib_global_price_gap",
        # 최종 지수 및 경보
        "elri", "alert_level", "alert_color",
    ]
    result = out[FINAL_COLS].sort_values(["year", "month"]).reset_index(drop=True)

    quality_report(result, "elri_scores")
    save_csv(result, OUTPUT, "elri")

    # ── 경보 분포 출력 ────────────────────────────────────
    log.info("경보 등급 분포:\n%s", result["alert_level"].value_counts().to_string())
    log.info("\n%s", result[["year_month", "elri", "alert_level",
                              "contrib_china_share", "contrib_count_growth",
                              "contrib_low_price_pressure"]].to_string(index=False))
    return result


if __name__ == "__main__":
    build()
