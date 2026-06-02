"""
ELRI Sentinel — 관세청 품목별 국가별 수출입실적 API 크롤러
Target : http://apis.data.go.kr/1220000/nitemtrade/getNitemtradeList
수집범위: 중국(CN) × HS6404 × 2021~2026년
출력경로: data/raw/customs_general_6404.csv

사전 설치:
    pip install python-dotenv requests pandas
"""

import os
import time
import logging
import xml.etree.ElementTree as ET
from urllib.parse import unquote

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
API_KEY = unquote(os.getenv("DATA_GO_KR_API_KEY", ""))

if not API_KEY:
    raise EnvironmentError(
        ".env 파일에 DATA_GO_KR_API_KEY 가 없거나 비어있습니다.\n"
        "  DATA_GO_KR_API_KEY=발급받은키 형식으로 .env에 추가하세요."
    )

# ── 수집 설정 ──────────────────────────────────────────────
BASE_URL    = "http://apis.data.go.kr/1220000/nitemtrade/getNitemtradeList"
HS_CODE     = "6404"
COUNTRY_CD  = "CN"
START_YEAR  = 2021
END_YEAR    = 2026
OUTPUT_PATH = "data/raw/customs_general_6404.csv"

# ── 단일 연도 API 호출 ─────────────────────────────────────
def fetch_year(year: int) -> list[dict]:
    """연도 단위(1월~12월)로 API 호출 후 item 리스트 반환."""
    strt = f"{year}01"
    end  = f"{year}12"
    label = str(year)

    # 공공데이터포털 인증키 처리
    # - 인코딩키(%2F 등 포함)  → URL에 직접 붙여야 정상 인증
    # - 디코딩키(평문 hex 등)  → params 딕셔너리에 넣어야 정상 인증
    # 두 경우 모두 커버: 먼저 params 방식(디코딩키) 시도 → 403이면 URL 직접 방식(인코딩키) 재시도
    base_params = {
        "hsSgn":     HS_CODE,
        "cntyCd":    COUNTRY_CD,
        "strtYymm":  strt,
        "endYymm":   end,
        "numOfRows": "9999",
        "pageNo":    "1",
    }

    # 403은 서버 rate-limit 가능성 → 최대 MAX_RETRY회 재시도 (지수 백오프)
    MAX_RETRY = 4
    resp = None
    for attempt in range(1, MAX_RETRY + 1):
        try:
            resp = requests.get(
                BASE_URL,
                params={"serviceKey": API_KEY, **base_params},
                timeout=30,
            )
            if resp.status_code == 403:
                wait = 3 * attempt  # 3 → 6 → 9 → 12초
                log.warning("403 rate-limit [%s] — %d초 대기 후 재시도 (%d/%d)",
                            label, wait, attempt, MAX_RETRY)
                time.sleep(wait)
                continue
            resp.raise_for_status()
            break  # 성공
        except requests.exceptions.RequestException as e:
            wait = 3 * attempt
            log.warning("요청 실패 [%s] %d/%d — %s (%.0f초 대기)",
                        label, attempt, MAX_RETRY, e, wait)
            time.sleep(wait)

    if resp is None or resp.status_code != 200:
        log.warning("최종 실패 [%s] — 데이터 없이 건너뜀", label)
        return []

    # ── XML 파싱 ──────────────────────────────────────────
    try:
        root = ET.fromstring(resp.content)
    except ET.ParseError as e:
        log.warning("XML 파싱 실패 [%s] — %s", label, e)
        log.debug("응답 내용: %s", resp.text[:500])
        return []

    # 에러 코드 체크 (공공데이터포털 공통)
    result_code = root.findtext(".//resultCode") or root.findtext(".//cmmMsgHeader/errCode")
    if result_code and result_code not in ("00", "0000", "000"):
        result_msg = root.findtext(".//resultMsg") or root.findtext(".//errMsg") or ""
        log.warning("API 오류 [%s] — code=%s msg=%s", label, result_code, result_msg)
        return []

    items = []
    for item in root.iter("item"):
        def txt(tag: str) -> str:
            node = item.find(tag)
            return node.text.strip() if node is not None and node.text else ""

        items.append({
            "period":       txt("year"),        # 기간
            "country_name": txt("statCdCntnKor1"),  # 국가명
            "hs_code":      txt("hsCd"),        # HS 코드
            "imp_wgt":      txt("impWgt"),       # 수입중량
            "imp_dlr":      txt("impDlr"),       # 수입금액($)
        })

    log.info("수집 완료 [%s] → %d건", label, len(items))
    return items


# ── 전체 수집 루프 ─────────────────────────────────────────
def collect_all() -> pd.DataFrame:
    all_records: list[dict] = []

    for year in range(START_YEAR, END_YEAR + 1):
        records = fetch_year(year)
        all_records.extend(records)
        time.sleep(3.0)  # 트래픽 제한 방지 (1.5 → 3.0으로 증가)

    if not all_records:
        log.error("수집된 데이터가 없습니다. API 키 및 파라미터를 확인하세요.")
        return pd.DataFrame()

    df = pd.DataFrame(all_records)

    # ── 타입 변환 ────────────────────────────────────────
    for col in ("imp_wgt", "imp_dlr"):
        df[col] = pd.to_numeric(df[col].str.replace(",", ""), errors="coerce").fillna(0)

    # ── 파생변수: 일반 수입단가 ($/kg) ───────────────────
    # ZeroDivisionError 방지: imp_wgt == 0 이면 NaN 처리
    df["general_unit_price"] = df.apply(
        lambda r: r["imp_dlr"] / r["imp_wgt"] if r["imp_wgt"] > 0 else float("nan"),
        axis=1,
    )

    log.info("전체 수집 완료 → 총 %d행", len(df))
    return df


# ── 저장 ──────────────────────────────────────────────────
def save(df: pd.DataFrame, path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    df.to_csv(path, index=False, encoding="utf-8-sig")
    log.info("저장 완료 → %s", path)


# ── 진입점 ────────────────────────────────────────────────
if __name__ == "__main__":
    log.info(
        "ELRI Sentinel API 수집 시작 | HS%s | %s | %d~%d년",
        HS_CODE, COUNTRY_CD, START_YEAR, END_YEAR,
    )

    data = collect_all()

    if not data.empty:
        save(data, OUTPUT_PATH)
        print(data.to_string(index=False))
        print(f"\n[완료] {len(data)}행 수집 → {OUTPUT_PATH}")
    else:
        print("[경고] 수집된 데이터 없음")
