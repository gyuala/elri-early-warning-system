'use client'

import type { ElriMonthly } from '@/lib/types'
import { ALERT_COLORS, ALERT_BG } from '@/lib/types'
import ContribBars from './ContribBars'

interface Props {
  data: ElriMonthly
  onClose: () => void
}

export default function DrilldownPanel({ data, onClose }: Props) {
  const ac = ALERT_COLORS[data.alert_level] ?? '#002D72'
  const ab = ALERT_BG[data.alert_level] ?? '#E3EBF8'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.45)' }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl p-5 w-80 relative"
        onClick={e => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-[#8A9BB0] hover:text-[#1a2744] text-lg leading-none"
        >
          ×
        </button>

        {/* Header */}
        <div className="flex items-center gap-2 mb-4">
          <span
            className="text-lg font-bold"
            style={{ color: ac }}
          >
            {data.year_month}
          </span>
          <span
            className="px-2 py-0.5 rounded-full text-[9px] font-bold"
            style={{ background: ab, color: ac }}
          >
            {data.alert_level}
          </span>
          <span className="ml-auto text-2xl font-bold" style={{ color: ac }}>
            {data.elri.toFixed(1)}
          </span>
          <span className="text-[10px] text-[#8A9BB0]">/ 100</span>
        </div>

        {/* 변수별 기여도 */}
        <ContribBars data={data} />

        {/* 원지표 */}
        <div className="mt-3 text-[8px] text-[#6B7C93] grid grid-cols-2 gap-1">
          {[
            ['중국 건수비중', `${(data.cn_cnt_ratio ?? 0).toFixed(1)}%`],
            ['건당 평균금액', `$${(data.cnt_per_amt ?? 0).toFixed(1)}`],
            ['건수 YoY',      `${data.ecom_cnt_yoy != null ? (data.ecom_cnt_yoy >= 0 ? '+' : '') + data.ecom_cnt_yoy.toFixed(1) + '%' : '—'}`],
            ['수입단가($/kg)', `$${(data.cus_unit_price_kg ?? 0).toFixed(1)}`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between bg-[#F0F4FA] rounded px-2 py-1">
              <span>{k}</span>
              <span className="font-semibold text-[#1a2744]">{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
