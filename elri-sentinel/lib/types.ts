// ── Supabase 테이블 타입 ──────────────────────────────────

export interface ElriMonthly {
  year_month: string          // "2024-04"
  year: number
  month: number
  elri: number
  alert_level: string         // 정상·관찰·주의·우선점검
  alert_color: string         // green·yellow·orange·red
  contrib_china_share: number
  contrib_count_growth: number
  contrib_low_price_pressure: number
  contrib_unit_price_drop: number
  contrib_global_price_gap: number
  ecom_amt: number            // 전자상거래 금액 ($)
  ecom_cnt: number            // 전자상거래 건수
  ecom_amt_ratio: number      // 전체 대비 금액 비중 (%)
  ecom_cnt_ratio: number      // 전체 대비 건수 비중 (%)
  tot_amt: number
  tot_cnt: number
  cn_rank: number
  cn_amt_ratio: number        // 중국 금액 비중 (%)
  cn_cnt_ratio: number        // 중국 건수 비중 (%)
  cus_unit_price_kg: number   // 수입단가 ($/kg)
  unit_price_ma3: number      // 3개월 이동평균
  unit_price_zscore_3m: number
  unit_price_deviation_pct: number
  cnt_per_amt: number         // 건당 평균금액 ($)
  ecom_cnt_yoy: number        // 건수 YoY (%)
  ecom_amt_yoy: number        // 금액 YoY (%)
  cus_imp_dlr_yoy: number
}

export interface CountryShare {
  year: number
  country_code: string        // "CN", "IT", "US"
  country_name: string
  rank: number
  amt: number                 // 전자상거래 금액 ($)
  amt_ratio: number           // 금액 비중 (%)
  cnt: number                 // 건수
  cnt_ratio: number           // 건수 비중 (%)
  tot_amt: number             // 전체 합계 금액
  tot_cnt: number             // 전체 합계 건수
}

export interface IntlPrice {
  year: number
  reporter: string            // "Korea", "USA", "Japan" (중국 수출 기준 수출 상대국)
  reporter_code: number
  trade_value: number
  quantity: number
  unit_price: number          // USD/kg (중국 수출 미러통계 기준)
}

// ── 파생 데이터 타입 ──────────────────────────────────────

export interface AnnualSummary {
  year: number
  totalCnt: number            // 만건
  cnCntRatio: number          // %
  avgPrice: number            // USD
  totalAmt: number            // 백만 달러
  cnAmtRatio: number          // %
  maxElri: number
  alertLabel: string
}

export interface HeatmapData {
  [year: number]: (number | null)[]  // 12개월 ELRI 값
}

export interface RelativeIndex {
  year: number
  korea: number               // 한국 단가 / 3국 평균
  japan: number               // 일본 단가 / 3국 평균
  usa: number                 // 미국 단가 / 3국 평균
  germany: number             // 미사용 (하위호환용)
  index: number               // korea / avg(korea, usa, japan) — 1.0에 근사하면 국제 동조
}

export type AlertLevel = '정상' | '관찰' | '주의' | '우선점검'

// ── 유틸 ─────────────────────────────────────────────────

export const ALERT_COLORS: Record<string, string> = {
  '정상':     '#27AE60',
  '관찰':     '#F39C12',
  '주의':     '#E65100',
  '우선점검': '#C8102E',
}

export const ALERT_BG: Record<string, string> = {
  '정상':     '#D4EFDF',
  '관찰':     '#FEF9E7',
  '주의':     '#FDF2E9',
  '우선점검': '#FDECEA',
}

export function elriColor(v: number): string {
  if (v >= 70) return '#C8102E'
  if (v >= 50) return '#E65100'
  if (v >= 30) return '#F39C12'
  return '#27AE60'
}

export function elriLabel(v: number): AlertLevel {
  if (v >= 70) return '우선점검'
  if (v >= 50) return '주의'
  if (v >= 30) return '관찰'
  return '정상'
}
