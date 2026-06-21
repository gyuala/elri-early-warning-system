"""
ELRI Sentinel — UN Comtrade HS6404 수입 데이터 수집기
API    : UN Comtrade API v1  (https://comtradeapi.un.org)
수집   : Korea·USA·Japan·Germany·Australia·UK·France ← China × HS6404 × 2021~2026
출력   : data/raw/comtrade_hs6404.csv

사전 설치:
    pip install requests pandas python-dotenv
"""

import os
import time
import logging
from pathlib import Path

import requests
import pandas as pd
from dotenv import load_dotenv

# ── 로깅 ──────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)

# ── 환경변수 로드 ──────────────────────────────────────────
load_dotenv()
API_KEY = os.getenv("COMTRADE_API_KEY", "")
if not API_KEY:
    raise EnvironmentError(
        ".env 에 COMTRADE_API_KEY 가 없습니다.\n"
        "  COMTRADE_API_KEY=발급받은키  형식으로 추가하세요."
    )

# ── 수집 설정 ──────────────────────────────────────────────
# UN Comtrade v1 엔드포인트
BASE_URL = "https://comtradeapi.un.org/data/v1/get/C/A/HS"

# 보고국 (Reporter)  →  UN M49 코드
# Japan·Germany는 데이터 품질 이슈(Japan: 2023년 수량 5.5배 급증, Germany: 수량 거의 0)로
# 기존 수집 데이터 신뢰 불가 → 재수집 후 품질 확인 필요
REPORTERS: dict[str, int] = {
    "Korea":     410,
    "USA":       842,
    "Japan":     392,   # 품질 확인 필요: 2023년 수량 이상 급증
    "Germany":   276,   # 품질 확인 필요: 수량 거의 0, 단가 불안정
    "Australia": 36,    # 신규: 아시아태평양, 중국 플랫폼 침투율 유사
    "UK":        826,   # 신규: 브렉시트 이후 독립 통관 체계
    "France":    251,   # 신규: EU 패션 소비 대국
}

PARTNER_CODE = 156        # 중국
HS_CODE      = "6404"
START_YEAR   = 2021
END_YEAR     = 2026
FLOW_CODE    = "M"        # M=수입(Import)
OUTPUT_PATH  = Path(__file__).parent.parent / "data" / "raw" / "comtrade_hs6404.csv"

# API 호출 제한 (무료 계정: 100 calls/day, 1 call/sec)
CALL_INTERVAL = 1.2       # 초당 1콜 제한 + 여유


# ── 단일 API 호출 ─────────────────────────────────────────
def fetch_one(reporter_name: str, reporter_code: int, year: int) -> list[dict]:
    """Reporter × Year 1건 조회 → 정제된 레코드 리스트 반환."""
    label = f"{reporter_name}/{year}"

    params = {
        "reporterCode":  reporter_code,
        "partnerCode":   PARTNER_CODE,
        "period":        year,
        "cmdCode":       HS_CODE,
        "flowCode":      FLOW_CODE,
        "includeDesc":   "true",
    }
    headers = {
        "Ocp-Apim-Subscription-Key": API_KEY,
    }

    MAX_RETRY = 3
    for attempt in range(1, MAX_RETRY + 1):
        try:
            resp = requests.get(BASE_URL, params=params, headers=headers, timeout=30)

            # 429 = Too Many Requests
            if resp.status_code == 429:
                wait = 10 * attempt
                log.warning("429 요청 제한 [%s] — %d초 대기 후 재시도 (%d/%d)",
                            label, wait, attempt, MAX_RETRY)
                time.sleep(wait)
                continue

            resp.raise_for_status()
            break

        except requests.exceptions.RequestException as e:
            wait = 5 * attempt
            log.warning("요청 실패 [%s] %d/%d — %s (%d초 대기)",
                        label, attempt, MAX_RETRY, e, wait)
            time.sleep(wait)
    else:
        log.error("최종 실패 [%s] — 건너뜀", label)
        return []

    # ── 응답 파싱 ──────────────────────────────────────────
    try:
        body = resp.json()
    except ValueError:
        log.warning("JSON 파싱 실패 [%s]", label)
        return []

    # API 오류 응답 체크
    # error 키는 항상 존재 → 값이 truthy일 때만 오류로 판단
    if body.get("error") or not body.get("data"):
        msg = body.get("message") or str(body.get("error")) or "데이터 없음"
        log.info("빈 결과 [%s] — %s", label, msg)
        return []

    records = []
    for row in body["data"]:
        qty        = row.get("qty") or 0
        trade_val  = row.get("primaryValue") or 0

        records.append({
            # ── 식별자 (Supabase PK 후보) ──────────────────
            "year":          row.get("period"),
            "reporter_code": reporter_code,
            "reporter":      row.get("reporterDesc", reporter_name),
            "partner_code":  PARTNER_CODE,
            "partner":       row.get("partnerDesc", "China"),
            "hs_code":       row.get("cmdCode", HS_CODE),
            "flow":          row.get("flowDesc", "Import"),
            # ── 핵심 수치 ──────────────────────────────────
            "trade_value":   trade_val,           # USD
            "quantity":      qty,
            "quantity_unit": row.get("qtyUnitAbbr", ""),
            # ── 파생변수: 단가 (USD / 수량단위) ───────────
            "unit_price":    round(trade_val / qty, 4) if qty > 0 else None,
        })

    log.info("수집 완료 [%s] → %d건", label, len(records))
    return records


# ── 전체 수집 루프 ─────────────────────────────────────────
def collect_all() -> pd.DataFrame:
    all_records: list[dict] = []
    total_calls = len(REPORTERS) * (END_YEAR - START_YEAR + 1)
    log.info("총 API 호출 예정: %d회 (무료 한도 100회/일 확인)", total_calls)

    for reporter_name, reporter_code in REPORTERS.items():
        for year in range(START_YEAR, END_YEAR + 1):
            records = fetch_one(reporter_name, reporter_code, year)
            all_records.extend(records)
            time.sleep(CALL_INTERVAL)

    if not all_records:
        log.error("수집된 데이터가 없습니다. API 키와 파라미터를 확인하세요.")
        return pd.DataFrame()

    df = pd.DataFrame(all_records)

    # 타입 정리
    df["year"]        = pd.to_numeric(df["year"], errors="coerce").astype("Int64")
    df["trade_value"] = pd.to_numeric(df["trade_value"], errors="coerce")
    df["quantity"]    = pd.to_numeric(df["quantity"],    errors="coerce")
    df["unit_price"]  = pd.to_numeric(df["unit_price"],  errors="coerce")

    # 정렬
    df.sort_values(["year", "reporter", "hs_code"], inplace=True)
    df.reset_index(drop=True, inplace=True)

    log.info("전체 수집 완료 → %d행 × %d컬럼", *df.shape)
    return df


# ── 저장 ──────────────────────────────────────────────────
def save(df: pd.DataFrame, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=False, encoding="utf-8-sig")
    log.info("저장 완료 → %s", path)


# ── 진입점 ────────────────────────────────────────────────
if __name__ == "__main__":
    log.info(
        "ELRI Sentinel Comtrade 수집 시작 | HS%s | 파트너: 중국 | %d~%d년",
        HS_CODE, START_YEAR, END_YEAR,
    )
    df = collect_all()

    if not df.empty:
        save(df, OUTPUT_PATH)
        print(df.to_string(index=False))
        print(f"\n[완료] {len(df)}행 → {OUTPUT_PATH}")
    else:
        print("[경고] 수집 데이터 없음")
