'use client'

import '@/lib/chartjs-register'
import { Line } from 'react-chartjs-2'
import type { ChartOptions } from 'chart.js'
import type { CountryShare, ElriMonthly } from '@/lib/types'
import Tooltip from '@/components/Tooltip'

interface Props {
  countryShare: CountryShare[]
  monthly: ElriMonthly[]
}

export default function CountTrend({ countryShare, monthly }: Props) {
  const years = [2021, 2022, 2023, 2024, 2025, 2026]
  const labels = years.map(y => y === 2026 ? '2026*' : String(y))

  // 연간 전체 건수 (만건) — 2026은 월평균 × 12로 연환산
  const totalCnt = years.map(yr => {
    const rows = monthly.filter(d => d.year === yr)
    if (rows.length === 0) return null
    const sum = rows.reduce((s, r) => s + (r.ecom_cnt ?? 0), 0)
    const annualized = yr === 2026 ? (sum / rows.length) * 12 : sum
    return Math.round(annualized / 10000)
  })

  // 중국 건수 (만건) = 전체 × 연평균 cn_cnt_ratio
  const cnCnt = years.map((yr, i) => {
    const rows = monthly.filter(d => d.year === yr)
    if (rows.length === 0 || totalCnt[i] == null) return null
    const avgRatio = rows.reduce((s, r) => s + (r.cn_cnt_ratio ?? 0), 0) / rows.length
    return Math.round((totalCnt[i]! * avgRatio) / 100)
  })

  // 기타 = 전체 - 중국
  const otherCnt = years.map((_, i) => {
    const t = totalCnt[i], c = cnCnt[i]
    return (t != null && c != null) ? t - c : null
  })

  const hasSBData = totalCnt.some(v => v != null && v > 0)
  const totalFB = [4059, 4289, 4756, 6276, 6660, 7180]
  const cnFB    = [1632, 2694, 4052, 5661, 6284, 6780]
  const otherFB = [2427, 1595, 704,  615,  376,  400]

  const total = hasSBData ? totalCnt : totalFB
  const cn    = hasSBData ? cnCnt    : cnFB
  const other = hasSBData ? otherCnt : otherFB

  const data = {
    labels,
    datasets: [
      {
        label: '전체',
        data: total,
        borderColor: '#002D72',
        borderWidth: 2,
        fill: true,
        backgroundColor: 'rgba(0,45,114,0.06)',
        pointRadius: 3,
        tension: 0.3,
      },
      {
        label: '중국',
        data: cn,
        borderColor: '#C8102E',
        borderWidth: 2,
        fill: false,
        pointRadius: 3,
        tension: 0.3,
      },
      {
        label: '기타',
        data: other,
        borderColor: '#00843D',
        borderWidth: 1.5,
        borderDash: [4, 2],
        fill: false,
        pointRadius: 2,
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
        callbacks: { label: ctx => `${ctx.dataset.label}: ${ctx.raw}만건` },
      },
    },
    scales: {
      x: { ticks: { font: { size: 9 } }, grid: { display: false } },
      y: {
        ticks: { font: { size: 11 }, callback: v => Number(v).toLocaleString() + '만' },
        grid: { color: 'rgba(0,0,0,0.04)' },
      },
    },
  }

  return (
    <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            HS6404 전자상거래 수입건수 추이
          </span>
          <Tooltip content={`* 2026년은 1~4월 실적 데이터를\n연간으로 환산한 추정치입니다.\n(월평균 × 12개월)\n\n실제 연간 합계와 다를 수 있으며\n추세 파악 목적으로만 활용하세요.`} />
        </div>
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#E3EBF8] text-[#002D72] font-semibold">
          전체·중국·기타
        </span>
      </div>
      <div style={{ height: 160 }}>
        <Line data={data} options={options} />
      </div>
      <div className="flex-1 min-h-[8px]" />
      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> {(() => {
          const validTotal = total.filter(v => v != null) as number[]
          if (validTotal.length < 2) return '수입건수 추이 — 중국 비중 급증 구조 확인'
          const latest = validTotal[validTotal.length - 1]
          const prev = validTotal[validTotal.length - 2]
          const yoy = Math.round((latest - prev) / prev * 100)
          const cnLatest = (cn.filter(v => v != null) as number[]).pop() ?? 0
          const cnRatio = latest > 0 ? Math.round((cnLatest / latest) * 100) : 0
          const sign = yoy >= 0 ? '+' : ''
          return `최근 연 ${latest.toLocaleString()}만건(전년 ${sign}${yoy}%) — 중국 비중 ${cnRatio}%로 쏠림 심화`
        })()}
      </div>
    </div>
  )
}
