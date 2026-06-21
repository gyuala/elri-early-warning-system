'use client'

import '@/lib/chartjs-register'
import { useRef, useEffect, useState } from 'react'
import { Bar } from 'react-chartjs-2'
import type { ChartOptions, ChartData } from 'chart.js'
import type { ElriMonthly } from '@/lib/types'
import { elriColor } from '@/lib/types'
import Tooltip from '@/components/Tooltip'

interface Props {
  monthly: ElriMonthly[]
  onSelectMonth?: (ym: string) => void
  fillHeight?: boolean
}

function shortLabel(d: ElriMonthly): string {
  if (d.month === 1 || d.month === 4 || d.month === 7 || d.month === 10) {
    return `${String(d.year).slice(2)}.${d.month}`
  }
  return ''
}

/** 컨테이너 너비 → 표시할 최근 N개월 */
function barsFromWidth(w: number, total: number): number {
  if (w <= 0) return total
  // 막대 최소 7px 기준으로 계산, 최소 12개월 보장
  const byPx = Math.floor(w / 7)
  return Math.max(12, Math.min(total, byPx))
}

export default function ElriTrend({ monthly, onSelectMonth, fillHeight }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState(monthly.length)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const ro = new ResizeObserver(entries => {
      const w = entries[0].contentRect.width
      setVisibleCount(barsFromWidth(w, monthly.length))
    })
    ro.observe(el)
    // 초기값
    setVisibleCount(barsFromWidth(el.clientWidth, monthly.length))
    return () => ro.disconnect()
  }, [monthly.length])

  // 최근 visibleCount개월만 표시
  const visible = monthly.slice(-visibleCount)
  const hiddenCount = monthly.length - visible.length

  const labels = visible.map(d => shortLabel(d))
  const values = visible.map(d => d.elri)
  const colors = values.map(v => elriColor(v))

  const data: ChartData<'bar'> = {
    labels,
    datasets: [
      {
        type: 'bar' as const,
        data: values,
        backgroundColor: colors,
        borderWidth: 0,
        borderRadius: 2,
      },
      {
        type: 'line' as const,
        data: Array(visible.length).fill(70),
        borderColor: '#C8102E',
        borderWidth: 1.2,
        borderDash: [5, 3],
        pointRadius: 0,
        fill: false,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
    ],
  }

  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        titleFont: { size: 9 },
        bodyFont: { size: 9 },
        callbacks: {
          title: items => {
            const idx = items[0].dataIndex
            return visible[idx]?.year_month ?? ''
          },
          label: ctx => `ELRI: ${(ctx.raw as number).toFixed(1)}`,
        },
      },
    },
    onClick: (_, elements) => {
      if (elements.length > 0 && onSelectMonth) {
        const idx = elements[0].index
        onSelectMonth(visible[idx].year_month)
      }
    },
    scales: {
      x: {
        ticks: { font: { size: 10 }, maxRotation: 45, autoSkip: false },
        grid: { display: false },
      },
      y: {
        min: 0,
        max: 100,
        ticks: { font: { size: 11 }, stepSize: 25 },
        grid: { color: 'rgba(0,0,0,0.04)' },
      },
    },
  }

  const firstVisible = visible[0]?.year_month ?? ''
  const lastVisible = visible[visible.length - 1]?.year_month ?? ''

  return (
    <div className={`bg-white rounded-lg px-3 py-2.5 flex flex-col ${fillHeight ? 'h-full' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            ELRI 월별 추이
          </span>
          <Tooltip content={`빨간 점선(70점)을 넘는 달이 '우선점검' 발령 대상\n\n📌 보는 법\n· 점수 상승 추세 → 선제 대응 필요\n· 70 이상 지속 → 구조적 문제\n· 간헐적 급등 → 계절성·이벤트 기인\n\n바 클릭 시 해당 월 변수 분해 확인 가능`} />
          {firstVisible && (
            <span className="text-[11px] text-[#8A9BB0]">
              {hiddenCount > 0
                ? `${firstVisible} ~ ${lastVisible} (${hiddenCount}개월 숨김)`
                : `${firstVisible} ~ ${lastVisible}`}
            </span>
          )}
        </div>
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#FDECEA] text-[#C8102E] font-semibold shrink-0">
          우선점검 {monthly.filter(d => d.elri >= 70).length}회 발령
        </span>
      </div>
      <div ref={containerRef} className={`relative ${fillHeight ? 'flex-1 min-h-0' : ''}`} style={fillHeight ? {} : { height: 148 }}>
        <Bar data={data} options={options} />
      </div>
      <div className="flex gap-3.5 mt-1.5 text-[11px] text-[#8A9BB0]">
        {[
          ['#27AE60','정상(0~30)'],
          ['#F39C12','관찰(30~50)'],
          ['#E65100','주의(50~70)'],
          ['#C8102E','우선점검(≥70)'],
        ].map(([color, label]) => (
          <span key={label} className="flex items-center gap-1">
            <span style={{ display:'inline-block', width:8, height:3, background:color, borderRadius:1 }} />
            {label}
          </span>
        ))}
        <span className="ml-auto text-[10px]">바 클릭 → 상세 분해</span>
      </div>
      <div className="h-2" />

      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> {(() => {
          const highMonths = monthly.filter(d => d.elri >= 70)
          if (highMonths.length === 0) return '우선점검 발령 이력 없음 — 현재 정상 범위 유지 중'
          const first = highMonths[0]
          const last = highMonths[highMonths.length - 1]
          // 최근 연속 발령 구간 계산
          const latestYear = last.year
          const recentCount = monthly.filter(d => d.year >= latestYear && d.elri >= 70).length
          return `${first.year}년 이후 우선점검(≥70) ${highMonths.length}회 — ${recentCount > 2 ? '최근에도 지속 유지, 구조적 악화 신호' : '일시적 급등 패턴 관찰 중'}`
        })()}
      </div>
    </div>
  )
}
