'use client'

import type { IntlPrice, RelativeIndex } from '@/lib/types'
import IntlPriceChart from '@/components/charts/IntlPriceChart'
import RelativeIndexChart from '@/components/charts/RelativeIndex'
import ComparisonBar from '@/components/charts/ComparisonBar'
import Tooltip from '@/components/Tooltip'

interface Props {
  intlPrice: IntlPrice[]
  relativeIndex: RelativeIndex[]
}

const POLICIES = [
  {
    border: '#C8102E',
    title: '① 단기 즉시',
    color: '#C8102E',
    body: '우선점검 발령 7개월 소급 조사. $50 미만 반복건 집중 추출. 언더밸류 입증서류 징구',
  },
  {
    border: '#E65100',
    title: '② 중기 3~6개월',
    color: '#E65100',
    body: '4월·10~11월 집중감시 기간 지정. ELRI≥60 사전경보 도입. 분할수입 패턴 자동탐지',
  },
  {
    border: '#1565C0',
    title: '③ 장기 시스템화',
    color: '#1565C0',
    body: '플랫폼(테무·알리) 데이터 협력 MOU. 실제 판매가-신고가 대조 자동화. ELRI 실시간 갱신',
  },
  {
    border: '#00843D',
    title: '④ 정책 제언',
    color: '#00843D',
    body: '면세한도 조정 검토. 국가별 의존도 리스크 기준 마련. 전자상거래 특별심사 법제화',
  },
]

// 국가별 최신 단가 (2024년 기준)
function getLatestPrice(intlPrice: IntlPrice[], reporter: string[], year = 2024): number | null {
  const row = intlPrice.find(d =>
    reporter.includes(d.reporter) && d.year === year
  )
  return row?.unit_price ?? null
}

export default function Page3({ intlPrice, relativeIndex }: Props) {
  const korea  = getLatestPrice(intlPrice, ['Korea', '한국']) ?? 14.0
  const usa    = getLatestPrice(intlPrice, ['USA', '미국'])   ?? 13.4
  const japan  = getLatestPrice(intlPrice, ['Japan', '일본']) ?? 12.9
  const maxBar = Math.max(korea, usa, japan)

  // 3국 평균 대비 격차 계산 (반론 검증용)
  const avg3 = (korea + usa + japan) / 3
  const kPct = Math.round((korea / avg3 - 1) * 100)

  const countries = [
    { flag: '🇺🇸', name: '미국', val: usa,   isKorea: false },
    { flag: '🇯🇵', name: '일본', val: japan, isKorea: false },
    { flag: '🇰🇷', name: '한국', val: korea, isKorea: true  },
  ]

  return (
    <div className="p-2.5">
      {/* Top row: 2 charts */}
      <div className="grid gap-2 mb-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <IntlPriceChart intlPrice={intlPrice} />
        <RelativeIndexChart data={relativeIndex} />
      </div>

      {/* Middle row: comparison chart + country bars */}
      <div className="grid gap-2 mb-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <ComparisonBar intlPrice={intlPrice} />

        {/* Country comparison bars */}
        <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
              국가별 단가 수준 비교 (2024, 반론 검증)
            </span>
            <Tooltip content={`중국 수출 미러통계 기준으로 한국·미국·일본의\n2024년 대중국 HS6404 수입단가를 비교합니다.\n\n📌 해석\n· 세 국가 단가가 유사하면\n  → 한국만 저가를 받는 것이 아님 (반론 검증)\n· 이상징후의 본질은 단가 수준이 아닌\n  수입건수 급증 + 건당 금액 구조적 하락\n\n출처: UN Comtrade (중국 수출, HS6404)`} />
          </div>
          <div className="text-[11px] text-[#8A9BB0] uppercase font-semibold tracking-wide mb-2">
            중국 수출 미러통계 기준 (USD/kg, 2024)
          </div>

          {countries.map(({ flag, name, val, isKorea }) => (
            <div key={name} className="flex items-center gap-1.5 mb-1.5">
              <span className="text-[11px] w-[18px]">{flag}</span>
              <span
                className="text-[11px] w-10"
                style={{ color: isKorea ? '#002D72' : '#6B7C93', fontWeight: isKorea ? 700 : 400 }}
              >
                {name}
              </span>
              <div className="flex-1 h-3 bg-[#F0F4FA] rounded overflow-hidden relative">
                <div
                  className="h-full rounded-l"
                  style={{
                    width: `${(val / maxBar) * 100}%`,
                    background: '#1565C0',
                  }}
                />
              </div>
              <span
                className="text-[11px] font-semibold min-w-[36px] text-right"
                style={{ color: '#1a2744' }}
              >
                ${val.toFixed(1)}
              </span>
            </div>
          ))}

          <div className="flex-1 min-h-[8px]" />


          <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
            <span className="font-semibold text-[#002D72]">💡</span> 한국 ${korea.toFixed(1)} vs 미국 ${usa.toFixed(1)} vs 일본 ${japan.toFixed(1)} — 세 국가 모두 유사{kPct >= 0 ? `(한국 ${kPct}%p 높음)` : `(한국 ${Math.abs(kPct)}%p 낮음)`}, 단가 국제 이탈 없음
          </div>
        </div>
      </div>

      {/* Policy recommendations */}
      <div className="bg-white rounded-lg px-3 py-2.5 flex flex-col">
        <div className="flex items-center gap-1.5 mb-3">
          <span className="text-[12px] font-bold text-[#002D72] uppercase tracking-wide">
            세관 조치 제안 — 단계별 권고
          </span>
          <Tooltip content={`ELRI 분석 결과를 바탕으로 한 단계별 세관 대응 방안입니다.\n\n① 단기: 현재 이상징후를 즉시 수사·추출\n② 중기: 반복 패턴에 대한 감시 체계 구축\n③ 장기: 플랫폼 연동 자동화 시스템화\n④ 정책: 제도·법제 정비로 근본 해결\n\n단계가 높을수록 구조적 대응이지만\n시행에 더 긴 시간이 필요합니다.\n\n※ 본 대시보드는 공개 통계 기반의 이상징후 탐지 지원 도구이며,\n개별 거래의 불법 여부를 판단하는 자료가 아닙니다.`} />
        </div>
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>
          {POLICIES.map(p => (
            <div
              key={p.title}
              className="bg-[#F0F4FA] rounded-md p-2"
              style={{ borderLeft: `3px solid ${p.border}` }}
            >
              <div className="text-[11px] font-bold mb-1" style={{ color: p.color }}>{p.title}</div>
              <div className="text-[11px] text-[#4A5568] leading-relaxed">{p.body}</div>
            </div>
          ))}
        </div>
        <div className="text-right text-[10px] text-[#A0AEC0] mt-1.5">
          출처: TRASS · 관세청 오픈API · UN Comtrade (중국 수출 미러통계)
        </div>
        <div className="flex-1 min-h-[8px]" />
        <div className="text-[10.5px] text-[#374151] leading-relaxed bg-[#F0F0EE] rounded-md px-2 py-1.5">
          <span className="font-semibold text-[#002D72]">💡</span> 단기 조사 → 중기 감시 → 장기 자동화 순으로 시행 시 ELRI 점수 구조적 하락 가능
        </div>
      </div>
    </div>
  )
}
