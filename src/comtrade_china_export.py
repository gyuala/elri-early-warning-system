"""
중국 수출 기준 미러 통계 수집
: 중국(156)이 각국에 수출한 HS6404 데이터를 수집
: 중국은 자국 수출을 직접 보고 → 수량 추정 오류 없음
출력: data/raw/comtrade_china_export.csv
"""

import os, time, logging
from pathlib import Path
import requests
import pandas as pd
from dotenv import load_dotenv

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger(__name__)

load_dotenv()
API_KEY = os.getenv("COMTRADE_API_KEY", "")
if not API_KEY:
    raise EnvironmentError(".env에 COMTRADE_API_KEY가 없습니다.")

BASE_URL = "https://comtradeapi.un.org/data/v1/get/C/A/HS"

# 중국(156) → 각국 수출
PARTNERS = {
    "Korea":   410,
    "USA":     842,
    "Japan":   392,
}

START_YEAR = 2021
END_YEAR   = 2025
OUTPUT_PATH = Path(__file__).parent.parent / "data" / "raw" / "comtrade_china_export.csv"


def fetch_one(partner_name, partner_code, year):
    params = {
        "reporterCode": 156,          # 중국이 보고
        "partnerCode":  partner_code, # 수출 대상국
        "period":       year,
        "cmdCode":      "6404",
        "flowCode":     "X",          # Export
        "includeDesc":  "true",
    }
    headers = {"Ocp-Apim-Subscription-Key": API_KEY}
    label = f"China→{partner_name}/{year}"

    for attempt in range(1, 4):
        try:
            r = requests.get(BASE_URL, params=params, headers=headers, timeout=30)
            if r.status_code == 429:
                time.sleep(10 * attempt); continue
            r.raise_for_status()
            break
        except Exception as e:
            log.warning("실패 [%s] %d/3 — %s", label, attempt, e)
            time.sleep(5 * attempt)
    else:
        log.error("최종 실패 [%s]", label); return []

    body = r.json()
    if not body.get("data"):
        log.info("빈 결과 [%s]", label); return []

    records = []
    for d in body["data"]:
        qty = d.get("qty") or 0
        val = d.get("primaryValue") or 0
        wgt = d.get("netWgt") or 0
        records.append({
            "year":           d.get("period"),
            "reporter":       "China",
            "partner":        partner_name,
            "partner_code":   partner_code,
            "trade_value":    val,
            "quantity":       qty,
            "quantity_unit":  d.get("qtyUnitAbbr", ""),
            "net_wgt_kg":     wgt,
            "unit_price":     round(val/qty, 4) if qty > 0 else None,
            "unit_price_kg":  round(val/wgt, 4) if wgt > 0 else None,
            "isReported":     d.get("isReported"),
            "isQtyEstimated": d.get("isQtyEstimated"),
            "isWgtEstimated": d.get("isNetWgtEstimated"),
        })
    log.info("수집 완료 [%s] → %d건", label, len(records))
    return records


def main():
    all_records = []
    for partner_name, partner_code in PARTNERS.items():
        for year in range(START_YEAR, END_YEAR + 1):
            all_records.extend(fetch_one(partner_name, partner_code, year))
            time.sleep(1.3)

    if not all_records:
        print("[경고] 수집 데이터 없음"); return

    df = pd.DataFrame(all_records)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_PATH, index=False, encoding="utf-8-sig")
    print(df.to_string(index=False))
    print(f"\n[완료] {len(df)}행 → {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
