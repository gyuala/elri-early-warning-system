'use client'

import type { ElriMonthly } from '@/lib/types'
import Tooltip from './Tooltip'

interface Props {
  data: ElriMonthly
}

const VARS = [
  { key: 'contrib_china_share'        as const, label: '중국 의존도', color: '#002D72' },
  { key: 'contrib_low_price_pressure' as const, label: '저가 압력',   color: '#0066CC' },
  { key: 'contrib_unit_price_drop'    as const, label: '단가 이탈',   color: '#3399FF' },
  { key: 'contrib_count_growth'       as const, label: '건수 급증',   color: '#00843D' },
  { key: 'contrib_global_price_gap'   as const, label: '글로벌 격차', color: '#E65100' },
]

export default function ContribBars({ data }: Props) {
  const maxVal = Math.max(...VARS.map(v => data[v.key] ?? 0), 1)
  const total = VARS.reduce((s, v) => s + (data[v.key] ?? 0), 0)

  return (
    <div className="bg-white rounded-lg px-3 py-2.5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            변수별 기여도 ({data.year_month})
          </span>
          <Tooltip content={`ELRI 점수에 각 변수가 기여하는 점수 (합계 = ELRI 총점)\n\n가중치\n· 중국 의존도: 29%\n· 저가 압력: 29%\n· 건수 급증: 20%\n· 단가 이탈: 12%\n· 글로벌 격차: 10%\n\n막대가 길수록 해당 변수가 이상징후를 더 크게 유발`} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        {VARS.map(({ key, label, color }) => {
          const val = data[key] ?? 0
          const pct = (val / maxVal) * 100
          return (
            <div key={key} className="flex items-center gap-1.5">
              <div className="text-[11px] text-[#6B7C93] w-16 shrink-0">{label}</div>
              <div className="flex-1 h-2.5 bg-[#F0F4FA] rounded overflow-hidden">
                <div
                  className="h-full rounded transition-all duration-700"
                  style={{ width: `${pct}%`, background: color }}
                />
              </div>
              <div className="text-[11px] font-semibold text-[#1a2744] min-w-[36px] text-right">
                {val.toFixed(1)}점
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex-1 min-h-[8px]" />

      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> 중국 의존도 + 저가 압력이 전체의{' '}
        {total > 0
          ? Math.round(((data.contrib_china_share + data.contrib_low_price_pressure) / total) * 100)
          : 58}% — 공급망 쏠림이 핵심 원인
      </div>
    </div>
  )
}
