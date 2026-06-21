'use client'

import React from 'react'
import type { HeatmapData } from '@/lib/types'
import { elriColor } from '@/lib/types'
import Tooltip from './Tooltip'

interface Props {
  data: HeatmapData
  onSelect?: (yearMonth: string, elri: number) => void
}

const MONTHS = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월']
const YEARS = [2021, 2022, 2023, 2024, 2025, 2026]

function cellTextColor(v: number): string {
  return v >= 50 ? '#fff' : '#333'
}

export default function Heatmap({ data, onSelect }: Props) {
  return (
    <div className="bg-white rounded-lg px-3 py-2.5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            ELRI 월별 히트맵 (연도 × 월)
          </span>
          <Tooltip content={`셀 색상 = 해당 월의 ELRI 점수\n\n🟢 정상(0~30) · 🟡 관찰(30~50)\n🟠 주의(50~70) · 🔴 우선점검(≥70)\n\n가로로 읽으면 연도 내 계절 패턴,\n세로로 읽으면 같은 달의 연도별 악화 추세를 파악할 수 있습니다.\n\n셀 클릭 시 해당 월 변수 분해 확인 가능`} />
        </div>
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#E3EBF8] text-[#002D72] font-semibold">
          2021 ~ 2026
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '36px repeat(12, 1fr)',
          gap: '3px',
          fontSize: '10px',
        }}
      >
        {/* Month header row */}
        <div />
        {MONTHS.map(m => (
          <div
            key={m}
            className="text-center text-[#8A9BB0] font-medium py-0.5"
          >
            {m}
          </div>
        ))}

        {/* Data rows */}
        {YEARS.map(yr => (
          <React.Fragment key={yr}>
            <div
              className="flex items-center justify-end pr-1 text-[#6B7C93] font-semibold text-[10px]"
            >
              {yr}
            </div>
            {Array(12).fill(null).map((_, mi) => {
              const v = data[yr]?.[mi] ?? null
              const bg = v !== null ? elriColor(v) : '#F5F5F5'
              const tc = v !== null ? cellTextColor(v) : '#ccc'
              return (
                <div
                  key={`${yr}-${mi}`}
                  onClick={() => {
                    if (v !== null && onSelect) {
                      const ym = `${yr}-${String(mi + 1).padStart(2, '0')}`
                      onSelect(ym, v)
                    }
                  }}
                  title={v !== null ? `${yr}년 ${mi + 1}월: ${v.toFixed(1)}점` : '데이터 없음'}
                  style={{
                    background: bg,
                    color: tc,
                    height: 24,
                    borderRadius: 3,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    fontWeight: 600,
                    cursor: v !== null ? 'pointer' : 'default',
                    transition: 'opacity 0.15s',
                  }}
                  className="hover:opacity-80"
                >
                  {v !== null ? Math.round(v) : ''}
                </div>
              )
            })}
          </React.Fragment>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-1 mt-1.5 text-[11px] text-[#8A9BB0]">
        낮음
        {['#D4EFDF','#F9E79F','#F0B27A','#C8102E'].map(c => (
          <div key={c} style={{ width:14, height:9, background:c, borderRadius:1 }} />
        ))}
        높음
        <span className="ml-2 text-[10px]">셀 클릭 → 상세 분해</span>
      </div>
      {/* Insight */}
      <div className="flex-1 min-h-[8px]" />

      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> 4월·10~11월에 집중 발생 — 봄 시즌과 광군제 전후 반복 패턴 확인
      </div>
    </div>
  )
}
