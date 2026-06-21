'use client'

import '@/lib/chartjs-register'
import { Line } from 'react-chartjs-2'
import type { ChartOptions } from 'chart.js'
import type { CountryShare } from '@/lib/types'
import Tooltip from '@/components/Tooltip'

interface Props {
  countryShare: CountryShare[]
}

export default function RatioChart({ countryShare }: Props) {
  const years = [2021, 2022, 2023, 2024, 2025, 2026]
  const labels = years.map(y => y === 2026 ? '2026*' : String(y))

  const cn = years.map(yr =>
    countryShare.find(c => c.year === yr && c.country_code === 'CN')
  )

  const hasSBData = cn.some(c => c != null)

  // Supabase amt_ratio, cnt_ratio for China
  const amtRatio = hasSBData
    ? cn.map(c => c?.amt_ratio ?? null)
    : [19, 30, 61, 70, 81, 84]

  const cntRatio = hasSBData
    ? cn.map(c => c?.cnt_ratio ?? null)
    : [40, 55, 75, 90, 94, 95]

  const data = {
    labels,
    datasets: [
      {
        label: '금액비중',
        data: amtRatio,
        borderColor: '#002D72',
        borderWidth: 2,
        pointRadius: 3,
        fill: false,
        tension: 0.3,
      },
      {
        label: '건수비중',
        data: cntRatio,
        borderColor: '#C8102E',
        borderWidth: 2,
        pointRadius: 3,
        fill: false,
        tension: 0.3,
      },
    ],
  }

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { font: { size: 11 }, boxWidth: 10, padding: 8 },
      },
      tooltip: {
        titleFont: { size: 9 },
        bodyFont: { size: 9 },
        callbacks: { label: ctx => `${ctx.dataset.label}: ${ctx.raw}%` },
      },
    },
    scales: {
      x: { ticks: { font: { size: 9 } }, grid: { display: false } },
      y: {
        min: 0, max: 100,
        ticks: { font: { size: 11 }, callback: v => v + '%' },
        grid: { color: 'rgba(0,0,0,0.04)' },
      },
    },
  }

  return (
    <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            금액 비중 vs 건수 비중 (대중국)
          </span>
          <Tooltip content={`건수비중이 금액비중보다 높다 = 건당 단가가 낮다 = 저가 다건 구조\n\n📌 정상 패턴: 두 선이 비슷하게 움직임\n📌 이상 패턴: 건수비중이 금액비중을 크게 초과\n\n두 선의 격차가 벌어질수록\n단위당 신고금액이 낮아지는 것을 의미합니다.`} />
        </div>
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#FFF3E0] text-[#E65100] font-semibold">
          괴리 확대
        </span>
      </div>
      <div style={{ height: 160 }}>
        <Line data={data} options={options} />
      </div>
      <div className="flex-1 min-h-[8px]" />

      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> {(() => {
          // 최신 연도의 건수비중·금액비중 격차
          const latestCnt = [...cntRatio].reverse().find(v => v != null) as number | null
          const latestAmt = [...amtRatio].reverse().find(v => v != null) as number | null
          if (latestCnt == null || latestAmt == null) return '건수비중이 금액비중을 초과 — 저가 다건 구조 심화'
          const gap = Math.round(latestCnt - latestAmt)
          return `건수비중(${latestCnt.toFixed(1)}%)이 금액비중을 ${gap}%p 초과 — 저가 다건 집중 구조 심화`
        })()}
      </div>
    </div>
  )
}
