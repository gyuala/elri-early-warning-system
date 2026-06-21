'use client'

import '@/lib/chartjs-register'
import { Line } from 'react-chartjs-2'
import type { ChartOptions } from 'chart.js'
import type { ElriMonthly } from '@/lib/types'
import Tooltip from '@/components/Tooltip'

interface Props {
  monthly: ElriMonthly[]
}

export default function AvgPriceChart({ monthly }: Props) {
  const hasSBData = monthly.length > 0 && monthly.some(d => d.cnt_per_amt != null)

  // 3개월마다 레이블 표시
  const reduced = hasSBData
    ? monthly.filter((_, i) => i % 3 === 0 || i === monthly.length - 1)
    : null

  const labels = reduced
    ? reduced.map(d => `${String(d.year).slice(2)}.${d.month}`)
    : ['21.1','21.7','22.1','22.7','23.1','23.7','24.1','24.7','25.1','25.7','26.1','26.4']

  const prices = reduced
    ? reduced.map(d => d.cnt_per_amt ?? null)
    : [66, 65, 65, 61, 60, 58, 40, 39, 38, 39, 38, 38]

  const ma3 = reduced
    ? reduced.map(d => d.unit_price_ma3 ?? null)
    : [67, 66, 65, 62, 61, 59, 45, 41, 39, 39, 38, 38]

  const data = {
    labels,
    datasets: [
      {
        label: '건당금액',
        data: prices,
        borderColor: '#C8102E',
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: '#C8102E',
        fill: true,
        backgroundColor: 'rgba(200,16,46,0.06)',
        tension: 0.3,
      },
      {
        label: '3개월MA',
        data: ma3,
        borderColor: '#8A9BB0',
        borderWidth: 1,
        borderDash: [3, 2],
        pointRadius: 0,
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
        callbacks: { label: ctx => `${ctx.dataset.label}: $${ctx.raw}` },
      },
    },
    scales: {
      x: {
        ticks: { font: { size: 11 }, maxRotation: 45, autoSkip: true, maxTicksLimit: 8 },
        grid: { display: false },
      },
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
            전자상거래 건당 평균금액 추이 (USD)
          </span>
          <Tooltip content={`전자상거래 수입 총금액 ÷ 수입 건수\n\n📌 기준\n· $50 이하: 저가 압력 상승\n· $40 이하: 언더밸류 의심 구간\n\n건수 증가율 > 금액 증가율이면\n건당 단가가 하락 중 → 분산 수입 패턴\n\n면세한도($150) 이하 분산 신고로\n관세를 회피하는 구조와 연동해 해석하세요.`} />
        </div>
        {(() => {
          const first = prices.find(v => v != null) as number | null
          const last = [...prices].reverse().find(v => v != null) as number | null
          if (first == null || last == null) return null
          return (
            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#FDECEA] text-[#C8102E] font-semibold">
              ${first.toFixed(0)}→${last.toFixed(0)} 하락
            </span>
          )
        })()}
      </div>
      <div style={{ height: 150 }}>
        <Line data={data} options={options} />
      </div>
      <div className="flex-1 min-h-[8px]" />

      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> {(() => {
          const latestPrice = [...prices].reverse().find(v => v != null) as number | null
          const firstPrice = prices.find(v => v != null) as number | null
          if (latestPrice == null) return '건당 평균금액 지속 하락 — 면세한도 분산 수입으로 관세 회피 의심'
          const level = latestPrice < 40 ? '언더밸류 의심 구간($40 이하)' : latestPrice < 50 ? '$50 이하 저가 압력 구간' : '정상 범위'
          const dropText = firstPrice != null && firstPrice !== latestPrice
            ? ` ($${firstPrice.toFixed(0)}→$${latestPrice.toFixed(0)} 하락)`
            : ''
          return `최근 건당 $${latestPrice.toFixed(1)} — ${level}${dropText}, 면세한도 분산 수입 의심`
        })()}
      </div>
    </div>
  )
}
