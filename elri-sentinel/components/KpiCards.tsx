'use client'

import type { ElriMonthly } from '@/lib/types'
import Tooltip from './Tooltip'

interface Props {
  latest: ElriMonthly | null
  latestRelIdx: number | null
  prevElri?: number | null
}

interface KpiItem {
  label: string
  value: string
  sub: string
  color: 'navy' | 'red' | 'amber' | 'green' | 'teal'
  tooltip: string
}

export default function KpiCards({ latest, latestRelIdx, prevElri }: Props) {
  if (!latest) {
    return (
      <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(5,minmax(0,1fr))' }}>
        {Array(5).fill(0).map((_, i) => (
          <div key={i} className="bg-white rounded-lg p-2.5 animate-pulse h-16" />
        ))}
      </div>
    )
  }

  const elriDiff = prevElri != null ? latest.elri - prevElri : null

  const items: KpiItem[] = [
    {
      label: `ELRI 종합 점수\n(${latest.year_month})`,
      value: latest.elri.toFixed(1),
      sub: `/ 100점 ${elriDiff != null ? (elriDiff >= 0 ? `▲ 전월 +${elriDiff.toFixed(1)}` : `▼ 전월 ${elriDiff.toFixed(1)}`) : ''}`,
      color: latest.elri >= 70 ? 'red' : latest.elri >= 50 ? 'amber' : 'navy',
      tooltip: `E-commerce Low-price Risk Index\n5개 변수의 가중합 (0~100점)\n\n🟢 정상: 0~30점\n🟡 관찰: 30~50점\n🟠 주의: 50~70점\n🔴 우선점검: 70점 이상\n\n임계값 70 ≈ 평균+1.3σ (상위 11%)`,
    },
    {
      label: '중국 건수 비중\n(전자상거래 기준)',
      value: `${(latest.cn_cnt_ratio ?? 0).toFixed(1)}%`,
      sub: '건수 기준 중국 의존도',
      color: (latest.cn_cnt_ratio ?? 0) >= 80 ? 'red' : 'amber',
      tooltip: `HS6404 전자상거래 수입 중\n중국발 신고 건수의 비중\n\n📌 기준\n· 80% 이상: 공급망 집중 위험\n· 90% 이상: 사실상 독점 구조\n\n출처: TRASS 전자상거래 통계`,
    },
    {
      label: '전자상거래\n건당 평균금액',
      value: `$${(latest.cnt_per_amt ?? 0).toFixed(1)}`,
      sub: latest.ecom_cnt_yoy != null
        ? `전월 대비 ${latest.ecom_amt_yoy >= 0 ? '+' : ''}${(latest.ecom_amt_yoy ?? 0).toFixed(1)}% ${latest.ecom_amt_yoy >= 0 ? '▲' : '▼'}`
        : '',
      color: (latest.cnt_per_amt ?? 999) < 45 ? 'red' : 'amber',
      tooltip: `수입 총금액 ÷ 수입 건수\n건수 급증 대비 금액이 낮을수록\n저가 다건 분산 수입 패턴 의심\n\n📌 기준\n· $50 이하: 저가 압력 상승\n· $40 이하: 언더밸류 의심 구간\n\n면세한도($150) 이하 분산 수입\n패턴과 연동해 해석`,
    },
    {
      label: '국제 단가\n상대지수',
      value: latestRelIdx != null ? latestRelIdx.toFixed(2) : '—',
      sub: latestRelIdx != null
        ? `주요국 평균 대비 ${Math.round((latestRelIdx - 1) * 100)}%`
        : '데이터 집계 중',
      color: (latestRelIdx ?? 1) < 0.85 ? 'red' : 'amber',
      tooltip: `한국 수입단가 ÷ 주요3국 평균단가\n(일본·미국·독일 기준)\n\n📌 기준\n· 1.0 = 정상 (동등 수준)\n· 0.8 미만: 이상 저가 의심\n· 현재: 주요국 대비 -32%\n\n동일 중국산이 한국으로만\n저가 신고되는 구조적 이상 탐지`,
    },
    {
      label: '전자상거래\n건수 증가율',
      value: latest.ecom_cnt_yoy != null
        ? `${latest.ecom_cnt_yoy >= 0 ? '+' : ''}${latest.ecom_cnt_yoy.toFixed(1)}%`
        : '—',
      sub: '전년 동월 대비 YoY',
      color: (latest.ecom_cnt_yoy ?? 0) >= 20 ? 'red' : 'amber',
      tooltip: `전년 동월 대비 수입 건수 증가율\n(Year-over-Year)\n\n📌 기준\n· +20% 이상: 급증 이상징후\n· +30% 이상: 우선점검 트리거\n\n금액 증가율이 건수 증가율보다\n낮으면 저가 다건 패턴으로 판단`,
    },
  ]

  const borderMap: Record<string, string> = {
    navy: '#002D72',
    red:  '#C8102E',
    amber:'#E65100',
    green:'#00843D',
    teal: '#00838F',
  }
  const valColorMap: Record<string, string> = {
    navy: '#1a2744',
    red:  '#C8102E',
    amber:'#E65100',
    green:'#00843D',
    teal: '#00838F',
  }

  return (
    <div
      className="grid gap-2 mb-2"
      style={{ gridTemplateColumns: 'repeat(5,minmax(0,1fr))' }}
    >
      {items.map((item, i) => (
        <div
          key={i}
          className="bg-white rounded-lg px-3 py-2.5 relative overflow-hidden"
          style={{ borderTop: `3px solid ${borderMap[item.color]}` }}
        >
          <div className="flex items-start justify-between mb-1 gap-1">
            <div className="text-[11px] text-[#6B7C93] font-medium leading-snug whitespace-pre-line">
              {item.label}
            </div>
            <Tooltip content={item.tooltip} />
          </div>
          <div
            className="text-[22px] font-bold leading-none"
            style={{ color: valColorMap[item.color] }}
          >
            {item.value}
          </div>
          <div className="text-[11px] text-[#8A9BB0] mt-0.5">{item.sub}</div>
        </div>
      ))}
    </div>
  )
}
