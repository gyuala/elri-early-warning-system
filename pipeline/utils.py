"""
pipeline/utils.py — 공통 유틸리티
"""

import logging
import os
from pathlib import Path

import pandas as pd

# ── 경로 상수 ──────────────────────────────────────────────
ROOT     = Path(__file__).resolve().parent.parent
RAW_DIR  = ROOT / "data" / "raw"
CLEAN_DIR = ROOT / "data" / "clean"
MART_DIR  = ROOT / "data" / "mart"

for d in (CLEAN_DIR, MART_DIR):
    d.mkdir(parents=True, exist_ok=True)

# ── 로깅 ──────────────────────────────────────────────────
def get_logger(name: str) -> logging.Logger:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
        datefmt="%H:%M:%S",
    )
    return logging.getLogger(name)


# ── CSV 저장 헬퍼 ─────────────────────────────────────────
def save_csv(df: pd.DataFrame, path: Path, label: str = "") -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=False, encoding="utf-8-sig")
    tag = f"[{label}] " if label else ""
    get_logger("utils").info("%s저장 완료 → %s  (%d행 × %d열)", tag, path.name, *df.shape)


# ── 품질 리포트 출력 ──────────────────────────────────────
def quality_report(df: pd.DataFrame, label: str) -> None:
    log = get_logger("QA")
    log.info("─── %s ───", label)
    log.info("  shape     : %d행 × %d열", *df.shape)
    log.info("  dtypes    : %s", df.dtypes.to_dict())
    nulls = df.isnull().sum()
    if nulls.any():
        log.warning("  nulls     : %s", nulls[nulls > 0].to_dict())
    dups = df.duplicated().sum()
    if dups:
        log.warning("  duplicates: %d건", dups)
    else:
        log.info("  duplicates: 0건 (정상)")
