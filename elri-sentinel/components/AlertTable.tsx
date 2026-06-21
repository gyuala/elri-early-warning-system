'use client'

import type { ElriMonthly } from '@/lib/types'

interface Props {
  alerts: ElriMonthly[]
  onSelect?: (row: ElriMonthly) => void
}

export default function AlertTable({ alerts, onSelect }: Props) {
  // 우선점검 이력 최대 7건
  const rows = alerts.slice(0, 7)

  // 주요 이상신호 텍스트 생성
  function anomalyText(row: ElriMonthly): string {
    const parts: string[] = []
    if ((row.ecom_cnt_yoy ?? 0) > 20) parts.push(`건수+${Math.round(row.ecom_cnt_yoy)}%`)
    if ((row.unit_price_deviation_pct ?? 0) < -10)
      parts.push(`단가${Math.round(row.unit_price_deviation_pct)}%`)
    if ((row.cn_cnt_ratio ?? 0) > 85) parts.push(`중국비중${row.cn_cnt_ratio.toFixed(1)}%`)
    if ((row.cnt_per_amt ?? 999) < 42) parts.push(`건당$${row.cnt_per_amt?.toFixed(1)}`)
    return parts.slice(0, 2).join('/') || '복합 이상징후'
  }

  return (
    <div className="bg-white rounded-lg px-3 py-2.5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
          우선점검 발령 이력
        </span>
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#FDECEA] text-[#C8102E] font-semibold">
          {alerts.length}건
        </span>
      </div>

      <table className="w-full text-[12px] border-collapse">
        <thead>
          <tr>
            {['기간','ELRI','주요 이상신호','등급'].map(h => (
              <th
                key={h}
                className="bg-[#F0F4FA] text-[#6B7C93] font-semibold px-1.5 py-1.5 text-left text-[11px] border-b border-[#E1E8F0]"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr
              key={row.year_month}
              onClick={() => onSelect?.(row)}
              className="cursor-pointer hover:bg-[#FFF8F8] transition-colors"
            >
              <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] font-bold">
                {row.year_month}
              </td>
              <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] font-bold text-[#C8102E]">
                {row.elri.toFixed(1)}
              </td>
              <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] text-[#6B7C93]">
                {anomalyText(row)}
              </td>
              <td className="px-1.5 py-1.5 border-b border-[#F0F4FA]">
                <span className="bg-[#FDECEA] text-[#C8102E] px-1.5 py-0.5 rounded-full text-[11px] font-semibold">
                  우선점검
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {(() => {
        if (alerts.length === 0) return null
        const peak = alerts.reduce((a, b) => a.elri > b.elri ? a : b)
        const cntSign = (peak.ecom_cnt_yoy ?? 0) > 0 ? '+' : ''
        const cntText = peak.ecom_cnt_yoy != null ? `건수 ${cntSign}${Math.round(peak.ecom_cnt_yoy)}%` : ''
        const priceText = peak.unit_price_deviation_pct != null
          ? `단가 ${Math.round(peak.unit_price_deviation_pct)}%`
          : ''
        const trigger = [cntText, priceText].filter(Boolean).join('·')
        return (
          <>
            <div className="flex-1 min-h-[8px]" />
            <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
              <span className="font-semibold text-[#002D72]">💡</span> {peak.year_month} 최고점({peak.elri.toFixed(1)}점){trigger ? ` — ${trigger} 동시 발생이 복합 트리거` : ''}
            </div>
          </>
        )
      })()}
    </div>
  )
}
