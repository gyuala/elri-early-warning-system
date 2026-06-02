"""
ELRI Sentinel — TRASS HS6404 전자상거래 통계 크롤러 (통합판)

수집 대상
  ① THE00502  품목동향  : 연도별 순위·금액·건수       → data/raw/trass_yearly_6404.csv
  ② THE00501  총괄      : 월별 시계열 금액·건수        → data/raw/trass_monthly_6404.csv

수집범위: START_YEAR ~ END_YEAR
"""

import time
import random
import os
import json
import logging
import datetime

import requests
import pandas as pd

# ── 로깅 ──────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger(__name__)

# ── 수집 범위 ──────────────────────────────────────────────
START_YEAR = 2021
END_YEAR   = 2026

OUTPUT_YEARLY   = "data/raw/trass_yearly_6404.csv"
OUTPUT_MONTHLY  = "data/raw/trass_monthly_6404.csv"
OUTPUT_COUNTRY  = "data/raw/trass_country_6404.csv"

# ── 공통 헤더 ──────────────────────────────────────────────
URL = "https://www.bandtrass.or.kr/theme/ecommerce.do"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/125.0.0.0 Safari/537.36"
    ),
    "Content-Type":   "application/x-www-form-urlencoded",
    "Referer":        "https://www.bandtrass.or.kr/theme/ecommerce.do",
    "Origin":         "https://www.bandtrass.or.kr",
    "Accept":         "application/json, text/javascript, */*; q=0.01",
    "X-Requested-With": "XMLHttpRequest",
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8",
}

# ── ① THE00502 품목동향 — 연도별 페이로드 ─────────────────
#    Network 탭에서 직접 확인한 실제 파라미터
PAYLOAD_YEARLY = {
    "command":      "THE00502Detail",
    "search":       "Y",
    "iframe":       "",
    "UNIT":         "1",
    "COL_NAME":     "",
    "EXCEL_LOG":    "",
    "MENU_CODE":    "THE00502",
    "MAX_YEAR_MON": "202604",
    "page":         "1",
    "S0010001":     "I",       # I=수입
    "HSK_UNIT":     "4",
    "SelectCd":     "6404",
    "S0010004":     "Y",       # 연도별 고정
    "pageRowCount": "50",
}

# ── ② THE00503 국가동향 — 연도별 페이로드 ────────────────
#    Network 탭에서 직접 확인한 실제 파라미터
#    중국 의존도 및 국가별 비중 분석용
PAYLOAD_COUNTRY = {
    "command":      "THE00503Detail",
    "search":       "Y",
    "iframe":       "",
    "UNIT":         "1",
    "COL_NAME":     "",
    "EXCEL_LOG":    "",
    "MENU_CODE":    "THE00503",
    "MAX_YEAR_MON": "202604",
    "page":         "1",
    "S0010001":     "I",       # I=수입
    "HSCD_UNIT":    "4",       # ※ THE00503은 HSCD_UNIT (THE00502는 HSK_UNIT)
    "SelectCd":     "6404",
    "S0010004":     "Y",       # 연도별 고정
    "pageRowCount": "99999",   # 전체 국가 수집
}

# ── ③ THE00501 총괄 — 월별 페이로드 ───────────────────────
#    THE00501 + S0010002=H(품목별) + S0010004=M + BASE_MONTH
#    ※ 실제 동작 여부는 첫 실행 시 로그로 확인
PAYLOAD_MONTHLY_BASE = {
    "command":      "THE00501Detail",
    "search":       "Y",
    "iframe":       "",
    "UNIT":         "1",
    "COL_NAME":     "",
    "EXCEL_LOG":    "",
    "MENU_CODE":    "THE00501",
    "MAX_YEAR_MON": "202604",
    "page":         "1",
    "S0010001":     "I",       # I=수입
    "S0010002":     "H",       # H=품목별
    "HSK_UNIT":     "4",
    "SelectCd":     "6404",
    "S0010004":     "M",       # 월별
    "pageRowCount": "99999",
}


# ── 공통 POST 요청 + JSON 파싱 ─────────────────────────────
def post_json(payload: dict, label: str) -> list | None:
    try:
        resp = requests.post(URL, headers=HEADERS, data=payload, timeout=30)
        resp.raise_for_status()
    except requests.exceptions.HTTPError as e:
        log.warning("HTTP 오류 [%s] — %s", label, e)
        return None
    except requests.exceptions.ConnectionError as e:
        log.warning("연결 오류 [%s] — %s", label, e)
        return None
    except requests.exceptions.Timeout:
        log.warning("타임아웃 [%s]", label)
        return None
    except requests.exceptions.RequestException as e:
        log.warning("요청 실패 [%s] — %s", label, e)
        return None

    try:
        body = resp.json()
    except ValueError:
        log.warning("JSON 파싱 실패 [%s] (status=%s)", label, resp.status_code)
        return None

    raw = body.get("gridData", "")
    if not raw:
        log.info("빈 결과 [%s]", label)
        return None

    if isinstance(raw, list):
        data = raw
    else:
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as e:
            log.warning("gridData 역직렬화 실패 [%s] — %s", label, e)
            return None

    if not data:
        log.info("빈 결과 [%s]", label)
        return None

    return data


# ── ① 연도별 수집 (THE00502) ──────────────────────────────
def collect_yearly() -> pd.DataFrame:
    frames = []
    for year in range(START_YEAR, END_YEAR + 1):
        payload = {**PAYLOAD_YEARLY, "BASE_YEAR": str(year)}
        data = post_json(payload, str(year))
        if data:
            df = pd.DataFrame(data)
            df.insert(0, "year", year)
            log.info("연도별 수집 [%d] → %d행", year, len(df))
            frames.append(df)
        time.sleep(random.uniform(1.0, 2.0))

    if not frames:
        log.error("연도별: 수집 데이터 없음")
        return pd.DataFrame()
    return pd.concat(frames, ignore_index=True)


# ── ② 국가별 수집 (THE00503) ────────────────────────────
def collect_country() -> pd.DataFrame:
    frames = []
    for year in range(START_YEAR, END_YEAR + 1):
        payload = {**PAYLOAD_COUNTRY, "BASE_YEAR": str(year)}
        data = post_json(payload, f"국가_{year}")
        if data:
            df = pd.DataFrame(data)
            df.insert(0, "year", year)
            log.info("국가별 수집 [%d] → %d개국", year, len(df))
            frames.append(df)
        time.sleep(random.uniform(1.0, 2.0))

    if not frames:
        log.error("국가별: 수집 데이터 없음")
        return pd.DataFrame()
    return pd.concat(frames, ignore_index=True)


# ── ③ 월별 수집 (THE00501) ───────────────────────────────
def collect_monthly() -> pd.DataFrame:
    frames = []
    now = datetime.date.today()

    for year in range(START_YEAR, END_YEAR + 1):
        for m in range(1, 13):
            if year == now.year and m > now.month:
                continue  # 미래 월 스킵

            month_str = f"{m:02d}"
            label = f"{year}-{month_str}"
            payload = {
                **PAYLOAD_MONTHLY_BASE,
                "BASE_YEAR":  str(year),
                "BASE_MONTH": month_str,
            }
            data = post_json(payload, label)
            if data:
                df = pd.DataFrame(data)
                df.insert(0, "year",  year)
                df.insert(1, "month", month_str)
                log.info("월별 수집 [%s] → %d행", label, len(df))
                frames.append(df)

            time.sleep(random.uniform(1.0, 2.0))

    if not frames:
        log.warning("월별: 수집 데이터 없음 — THE00501 파라미터 재확인 필요")
        return pd.DataFrame()
    return pd.concat(frames, ignore_index=True)


# ── 저장 ──────────────────────────────────────────────────
def save(df: pd.DataFrame, path: str) -> None:
    if df.empty:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    df.to_csv(path, index=False, encoding="utf-8-sig")
    log.info("저장 완료 → %s  (%d행)", path, len(df))


# ── 진입점 ────────────────────────────────────────────────
if __name__ == "__main__":
    log.info("ELRI Sentinel 크롤러 시작 | HS6404 | %d~%d년", START_YEAR, END_YEAR)

    log.info("─── ① 연도별 수집 (THE00502 품목동향) ───")
    yearly = collect_yearly()
    save(yearly, OUTPUT_YEARLY)

    log.info("─── ② 국가별 수집 (THE00503 국가동향) ───")
    country = collect_country()
    save(country, OUTPUT_COUNTRY)

    log.info("─── ③ 월별 수집 (THE00501 총괄) ───")
    monthly = collect_monthly()
    save(monthly, OUTPUT_MONTHLY)

    if not yearly.empty:
        print("\n[연도별 샘플]")
        print(yearly.to_string(index=False))

    if not country.empty:
        print("\n[국가별 샘플 (2026년 상위 10개국)]")
        print(country[country["year"] == 2026].head(10).to_string(index=False))

    if not monthly.empty:
        print("\n[월별 샘플 (상위 10행)]")
        print(monthly.head(10).to_string(index=False))
    else:
        print("\n[월별] 데이터 없음 — THE00501 파라미터 확인 필요")
        print("  → TRASS 총괄 탭에서 월별 선택 후 Network XHR payload 캡처 요망")
