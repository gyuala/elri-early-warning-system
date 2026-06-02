"""
ELRI Sentinel — 데이터 파이프라인 메인 실행 파일
실행: python main.py

레이어 구조
  raw   → data/raw/*.csv          (수집 원본, 수정 금지)
  clean → data/clean/*_clean.csv  (전처리 완료)
  mart  → data/mart/*_mart.csv    (분석용 통합 마트, 추후 구현)

Supabase 테이블 대응
  comtrade_clean     → comtrade_imports
  customs_clean      → customs_monthly
  trass_monthly_clean → trass_ecom_monthly
  trass_yearly_clean  → trass_ecom_yearly
  trass_country_clean → trass_ecom_country
"""

import sys
import traceback
import logging
from pathlib import Path

# ── 프로젝트 루트를 sys.path에 추가 ───────────────────────
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from pipeline.clean_comtrade       import clean as clean_comtrade
from pipeline.clean_customs        import clean as clean_customs
from pipeline.clean_trass_monthly  import clean as clean_trass_monthly
from pipeline.clean_trass_yearly   import clean as clean_trass_yearly
from pipeline.clean_trass_country  import clean as clean_trass_country
from pipeline.build_mart           import build as build_mart
from pipeline.elri_score           import build as build_elri
from pipeline.utils import get_logger

log = get_logger("main")

# ── 파이프라인 스텝 정의 ──────────────────────────────────
STEPS = [
    # ── Layer 1: clean ──────────────────────────────────
    ("comtrade_clean",      clean_comtrade),
    ("customs_clean",       clean_customs),
    ("trass_monthly_clean", clean_trass_monthly),
    ("trass_yearly_clean",  clean_trass_yearly),
    ("trass_country_clean", clean_trass_country),
    # ── Layer 2: mart ───────────────────────────────────
    ("mart_elri_features",  build_mart),
    # ── Layer 3: ELRI 지수 ───────────────────────────────
    ("elri_scores",         build_elri),
]


def run_pipeline(steps: list = None) -> dict:
    """
    전처리 파이프라인 실행.
    steps: 실행할 스텝 이름 리스트 (None이면 전체 실행)
    반환: {step_name: DataFrame}
    """
    target = steps or [name for name, _ in STEPS]
    results = {}
    errors  = {}

    log.info("=" * 55)
    log.info("ELRI Sentinel 전처리 파이프라인 시작")
    log.info("실행 대상: %s", target)
    log.info("=" * 55)

    for name, func in STEPS:
        if name not in target:
            log.info("[SKIP] %s", name)
            continue

        log.info("[RUN ] %s ...", name)
        try:
            df = func()
            results[name] = df
            log.info("[OK  ] %s — %d행 완료\n", name, len(df))
        except Exception as e:
            log.error("[FAIL] %s — %s", name, e)
            log.debug(traceback.format_exc())
            errors[name] = str(e)

    # ── 실행 요약 ──────────────────────────────────────────
    log.info("=" * 55)
    log.info("파이프라인 완료: 성공 %d / 실패 %d", len(results), len(errors))
    for name, df in results.items():
        log.info("  ✓ %-25s %d행 × %d열", name, *df.shape)
    for name, err in errors.items():
        log.error("  ✗ %-25s %s", name, err)
    log.info("=" * 55)

    if errors:
        log.warning("일부 스텝 실패 — data/raw 파일 경로와 컬럼명을 확인하세요.")

    return results


if __name__ == "__main__":
    # 특정 스텝만 실행하려면:
    # run_pipeline(["comtrade_clean", "customs_clean"])
    run_pipeline()
