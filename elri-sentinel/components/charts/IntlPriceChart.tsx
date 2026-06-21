'use client'

import '@/lib/chartjs-register'
import { Line } from 'react-chartjs-2'
import type { ChartOptions } from 'chart.js'
import type { IntlPrice } from '@/lib/types'
import Tooltip from '@/components/Tooltip'

interface Props {
  intlPrice: IntlPrice[]
}

export default function IntlPriceChart({ intlPrice }: Props) {
  // 구(舊) USD/쌍 데이터 감지: 독일 데이터가 있거나 값이 25 초과이면 구 데이터
  const isValidMirrorData = intlPrice.length > 0
    && !intlPrice.some(d => d.reporter === 'Germany' || d.reporter === '독일')
    && intlPrice.every(d => d.unit_price < 25)

  const REPORTERS = [
    { key: ['Korea', '한국'], label: '한국', color: '#C8102E', width: 2.5, dash: [], fill: 'rgba(200,16,46,0.06)' },
    { key: ['Japan', '일본'], label: '일본', color: '#1565C0', width: 2,   dash: [], fill: 'rgba(21,101,192,0.05)' },
    { key: ['USA',   '미국'], label: '미국', color: '#00843D', width: 2,   dash: [5, 3], fill: false },
  ]

  // 중국 수출 미러통계 기준 USD/kg 실측치 (fallback)
  const fallbackYears = [2021, 2022, 2023, 2024]
  const fallback: Record<string, number[]> = {
    '한국': [15.1, 15.7, 15.8, 14.0],
    '일본': [13.4, 14.3, 13.4, 12.9],
    '미국': [14.2, 16.3, 14.2, 13.4],
  }

  const years  = isValidMirrorData
    ? [...new Set(intlPrice.map(d => d.year))].sort()
    : fallbackYears
  const labels = years.map(String)

  const datasets = REPORTERS.map(r => ({
    label: r.label,
    data: isValidMirrorData
      ? years.map(yr => {
          const row = intlPrice.find(d => d.year === yr && r.key.includes(d.reporter))
          return row?.unit_price ?? null
        })
      : fallback[r.label],
    borderColor: r.color,
    borderWidth: r.width,
    borderDash: r.dash,
    pointRadius: 5,
    pointHoverRadius: 7,
    pointBackgroundColor: r.color,
    pointBorderColor: '#fff',
    pointBorderWidth: 1.5,
    fill: r.fill,
    tension: 0.35,
  }))

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: { font: { size: 11 }, boxWidth: 12, padding: 8, usePointStyle: true, pointStyleWidth: 10 },
      },
      tooltip: {
        titleFont: { size: 10 },
        bodyFont: { size: 10 },
        padding: 8,
        callbacks: { label: ctx => ` ${ctx.dataset.label}: $${(ctx.raw as number).toFixed(1)}/kg` },
      },
    },
    scales: {
      x: {
        ticks: { font: { size: 10 }, color: '#6B7C93' },
        grid: { display: false },
        border: { display: false },
      },
      y: {
        min: 10, max: 20,
        ticks: { font: { size: 10 }, color: '#6B7C93', callback: v => '$' + v, stepSize: 2 },
        grid: { color: 'rgba(0,0,0,0.06)', lineWidth: 1 },
        border: { display: false, dash: [4, 4] },
      },
    },
    interaction: { mode: 'index', intersect: false },
  }

  return (
    <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            중국 수출 미러통계 단가 추이 (USD/kg)
          </span>
          <Tooltip content={`중국이 UN Comtrade에 직접 신고한 수출 데이터(isReported=true)를\n기준으로, 한국·미국·일본에 대한 수출 단가를 비교합니다.\n\n📌 해석\n· 세 국가 선이 겹쳐 있으면\n  → 한국만 저가를 받는 것이 아님 (반론 검증)\n· 즉, 이상징후의 본질은 단가 이탈이 아닌\n  수입건수 급증 + 건당 금액 구조적 하락\n\n출처: UN Comtrade (중국 수출, HS6404)`} />
        </div>
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#E8F5E9] text-[#2E7D32] font-semibold">
          반론 검증
        </span>
      </div>
      {!isValidMirrorData && intlPrice.length > 0 && (
        <div className="text-[10px] text-[#E65100] bg-[#FFF3E0] rounded px-2 py-1 mb-1">
          ⚠ Supabase에 구 데이터가 남아 있습니다. <code>supabase_upload.py</code> 재실행 후 새로고침
        </div>
      )}
      <div style={{ height: 150 }}>
        <Line data={{ labels, datasets }} options={options} />
      </div>
      <div className="flex-1 min-h-[8px]" />

      <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
        <span className="font-semibold text-[#002D72]">💡</span> 세 국가 모두 $12~16/kg 범위 — 한국이 중국으로부터 유독 싼 가격을 받는 것이 아님
      </div>
    </div>
  )
}
