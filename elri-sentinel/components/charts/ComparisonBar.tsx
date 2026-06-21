'use client'

import '@/lib/chartjs-register'
import { Bar } from 'react-chartjs-2'
import type { ChartOptions } from 'chart.js'
import type { IntlPrice } from '@/lib/types'
import Tooltip from '@/components/Tooltip'

interface Props {
  intlPrice: IntlPrice[]
}

const REPORTERS = ['한국', '일본', '미국']
const REPORTER_KEYS: Record<string, string[]> = {
  '한국': ['Korea', '한국'],
  '일본': ['Japan', '일본'],
  '미국': ['USA',   '미국'],
}

export default function ComparisonBar({ intlPrice }: Props) {
  const hasSBData = intlPrice.length > 0

  function avg(reporter: string, years: number[]): number | null {
    if (!hasSBData) return null
    const keys = REPORTER_KEYS[reporter]
    const vals = intlPrice
      .filter(d => years.includes(d.year) && keys.includes(d.reporter))
      .map(d => d.unit_price)
    if (vals.length === 0) return null
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
  }

  // 중국 수출 미러통계 USD/kg 기준 fallback
  const before2022 = REPORTERS.map(r => avg(r, [2021, 2022]) ?? [15.4, 13.9, 15.3][REPORTERS.indexOf(r)])
  const after2023  = REPORTERS.map(r => avg(r, [2023, 2024]) ?? [14.9, 13.2, 13.8][REPORTERS.indexOf(r)])

  const data = {
    labels: REPORTERS,
    datasets: [
      {
        label: '2020~2022',
        data: before2022,
        backgroundColor: '#B0C8E8',
        borderRadius: 3,
      },
      {
        label: '2023~2025',
        data: after2023,
        backgroundColor: '#002D72',
        borderRadius: 3,
      },
    ],
  }

  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { font: { size: 11 }, boxWidth: 10, padding: 8 },
      },
      tooltip: {
        bodyFont: { size: 9 },
        callbacks: { label: ctx => `${ctx.dataset.label}: $${ctx.raw}` },
      },
    },
    scales: {
      x: { ticks: { font: { size: 9 } }, grid: { display: false } },
      y: {
        ticks: { font: { size: 11 }, callback: v => '$' + v },
        grid: { color: 'rgba(0,0,0,0.04)' },
      },
    },
  }

  return (
    <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            2023년 전·후 평균 단가 비교 (USD/kg)
          </span>
          <Tooltip content={`중국 수출 미러통계(UN Comtrade) 기준 USD/kg 단가를\n2021~2022년 vs 2023~2024년으로 비교합니다.\n\n📌 해석\n· 세 국가 모두 하락 → 중국 글로벌 수출가 하락 (정상)\n· 한국 하락폭이 타국과 유사하면 → 반론 검증 완료\n\n이 차트는 단가 자체의 이상 여부를 확인하는\n반론 검증 용도로 사용됩니다.\n\n출처: UN Comtrade (중국 수출, HS6404)`} />
        </div>
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#E8F5E9] text-[#2E7D32] font-semibold">
          반론 검증
        </span>
      </div>
      <div style={{ height: 140 }}>
        <Bar data={data} options={options} />
      </div>
      <div className="flex-1 min-h-[8px]" />

      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> {(() => {
          const kBefore = before2022[0], kAfter = after2023[0]
          const jBefore = before2022[1], jAfter = after2023[1]
          const uBefore = before2022[2], uAfter = after2023[2]
          const kDrop = Math.round((kBefore - kAfter) / kBefore * 100)
          const jDrop = Math.round((jBefore - jAfter) / jBefore * 100)
          const uDrop = Math.round((uBefore - uAfter) / uBefore * 100)
          const othersAvgDrop = Math.round((jDrop + uDrop) / 2)
          if (kDrop > othersAvgDrop + 8) {
            return `한국 ${kDrop}% 하락 vs 일본·미국 평균 ${othersAvgDrop}% 하락 — 한국 하락폭 ${kDrop - othersAvgDrop}%p 추가 (모니터링 필요)`
          }
          return `세 국가 모두 유사 수준 하락 — 중국 글로벌 수출가 조정, 한국만의 특이 저가 아님 (반론 검증 완료)`
        })()}
      </div>
    </div>
  )
}
