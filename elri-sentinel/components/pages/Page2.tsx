'use client'

import type { ElriMonthly, CountryShare, AnnualSummary } from '@/lib/types'
import { ALERT_COLORS, ALERT_BG } from '@/lib/types'
import CountTrend from '@/components/charts/CountTrend'
import RatioChart from '@/components/charts/RatioChart'
import AvgPriceChart from '@/components/charts/AvgPriceChart'
import Tooltip from '@/components/Tooltip'

interface Props {
  monthly: ElriMonthly[]
  countryShare: CountryShare[]
  annualSummary: AnnualSummary[]
}

const TIMELINE = [
  { year: '2018', dot: '#002D72', title: '알리익스프레스 한국 진출', desc: '한국어 서비스 시작, MAU 급증' },
  { year: '2021', dot: '#0066CC', title: 'ELRI 19% → 건수 급등 시작', desc: '대중국 수입건수 YoY +8~15%' },
  { year: '2023.7', dot: '#E65100', title: '테무(TEMU) 한국 공식 출시', desc: '출시 6개월 내 MAU 500만 돌파' },
  { year: '2024', dot: '#C8102E', title: '중국비중 70%↑ / ELRI 우선점검', desc: '건수 +38~44% 급증, 단가 -18% 하락' },
  { year: '2025.3', dot: '#C8102E', title: '쉬인(SHEIN) 한국 진출', desc: '초저가 패션·신발류 수입 가속' },
]

export default function Page2({ monthly, countryShare, annualSummary }: Props) {
  return (
    <div className="p-2.5">
      {/* Top row: 2 charts */}
      <div className="grid gap-2 mb-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <CountTrend countryShare={countryShare} monthly={monthly} />
        <RatioChart countryShare={countryShare} />
      </div>

      {/* Middle row: avg price + timeline */}
      <div className="grid gap-2 mb-2" style={{ gridTemplateColumns: '3fr 2fr' }}>
        <AvgPriceChart monthly={monthly} />

        {/* Platform timeline */}
        <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
              플랫폼 성장 타임라인
            </span>
            <Tooltip content={`중국발 초저가 플랫폼의 한국 진출 시점과\nELRI 점수 급등 시점을 연결합니다.\n\n플랫폼 진출 → 건수 급증 → 단가 하락 → ELRI 상승\n의 인과 흐름을 확인할 수 있습니다.`} />
          </div>
          <div className="relative pl-4">
            <div
              className="absolute left-[5px] top-0 bottom-0 w-0.5"
              style={{ background: '#E1E8F0' }}
            />
            {TIMELINE.map((item, i) => (
              <div key={i} className="relative mb-2 last:mb-0">
                <div
                  className="absolute left-[-13px] top-[2px] w-2.5 h-2.5 rounded-full border-2 border-white"
                  style={{ background: item.dot }}
                />
                <div className="text-[11px] font-bold text-[#002D72]">
                  {item.year} &nbsp; {item.title}
                </div>
                <div className="text-[11px] text-[#6B7C93] leading-snug">{item.desc}</div>
              </div>
            ))}
          </div>
          <div className="flex-1 min-h-[8px]" />

          <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
            <span className="font-semibold text-[#002D72]">💡</span> 플랫폼 진출 시점과 ELRI 급등 시점이 일치 — 플랫폼 저가 구조가 이상징후 주 원인
          </div>
        </div>
      </div>

      {/* Annual summary table */}
      <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
              연도별 전자상거래 수입 구조 비교
            </span>
            <Tooltip content={`건수·금액·단가를 3축으로 연도별 추세를 비교합니다.\n\n📌 핵심 확인 포인트\n· 건수 증가율 > 금액 증가율 → 저가 다건 구조\n· 중국 건수비중 > 중국 금액비중 → 단가 괴리\n· 건당평균 하락 + ELRI 상승 → 이상징후 심화\n\n우선점검(🔴) 행은 복합 이상징후 발생 연도\n\n* 2026년은 1~4월 실적을 연환산한 추정치`} />
          </div>
          <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[#E3EBF8] text-[#002D72] font-semibold">
            건수·금액·단가 3축 분석
          </span>
        </div>

        <table className="w-full text-[12px] border-collapse">
          <thead>
            <tr>
              {['연도','전체 건수(만)','중국 건수비중','건당평균($)','전체금액($백만)','중국금액비중','ELRI최고점','발령'].map(h => (
                <th key={h} className="bg-[#F0F4FA] text-[#6B7C93] font-semibold px-1.5 py-1.5 text-left text-[11px] border-b border-[#E1E8F0]">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {annualSummary.map(row => {
              const isAlert = row.alertLabel === '우선점검'
              const ac = ALERT_COLORS[row.alertLabel] ?? '#1a2744'
              const ab = ALERT_BG[row.alertLabel] ?? '#F0F4FA'
              return (
                <tr key={row.year} style={{ background: isAlert ? '#FFF8F8' : 'transparent' }}>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] font-bold">{row.year}{row.year === 2026 ? '*' : ''}</td>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA]" style={{ fontWeight: isAlert ? 700 : 400 }}>
                    {row.totalCnt || '—'}
                  </td>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] font-semibold" style={{ color: ac }}>
                    {row.cnCntRatio ? `${row.cnCntRatio.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] font-semibold" style={{ color: isAlert ? ac : '#1a2744' }}>
                    {row.avgPrice ? `${row.avgPrice.toFixed(1)}` : '—'}
                  </td>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA]" style={{ fontWeight: isAlert ? 700 : 400 }}>
                    {row.totalAmt || '—'}
                  </td>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] font-semibold" style={{ color: ac }}>
                    {row.cnAmtRatio ? `${row.cnAmtRatio.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA] font-bold" style={{ color: isAlert ? ac : '#1a2744' }}>
                    {row.maxElri}{isAlert ? '★' : ''}
                  </td>
                  <td className="px-1.5 py-1.5 border-b border-[#F0F4FA]">
                    <span
                      className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold"
                      style={{ background: ab, color: ac }}
                    >
                      {row.alertLabel}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className="text-right text-[10px] text-[#A0AEC0] mt-1">
          출처: TRASS 전자상거래 수출입 통계 · 관세청 오픈API
        </div>
        <div className="flex-1 min-h-[8px]" />
        <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
          <span className="font-semibold text-[#002D72]">💡</span> {(() => {
            const crossYear = annualSummary.find(r => r.year < 2026 && r.cnCntRatio > r.cnAmtRatio)
            const alertYears = annualSummary.filter(r => r.alertLabel === '우선점검').map(r => r.year)
            const latestAlertYear = alertYears.length > 0 ? Math.max(...alertYears) : null
            if (crossYear) {
              return `${crossYear.year}년부터 건수비중이 금액비중 초과 — 저가 다건 구조 고착화${latestAlertYear ? `, ${latestAlertYear}년 우선점검 발령` : ''}`
            }
            return '건수 증가율이 금액 증가율을 초과 — 저가 다건 구조 고착화'
          })()}
        </div>
      </div>
    </div>
  )
}
