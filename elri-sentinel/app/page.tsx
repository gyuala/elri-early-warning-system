'use client'

import { useState } from 'react'
import { useElriData } from '@/hooks/useElriData'
import Header from '@/components/Header'
import TabNav from '@/components/TabNav'
import Page1 from '@/components/pages/Page1'
import Page2 from '@/components/pages/Page2'
import Page3 from '@/components/pages/Page3'
import DrilldownPanel from '@/components/DrilldownPanel'

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState(0)
  const [selectedYM, setSelectedYM] = useState<string | null>(null)

  const {
    loading, error, refresh,
    monthly, countryShare, intlPrice,
    latest, heatmap, alerts, annualSummary, relativeIndex, latestRelIdx,
  } = useElriData()

  // 선택된 월의 데이터 찾기 (드릴다운)
  const selectedMonth = selectedYM
    ? monthly.find(d => d.year_month === selectedYM) ?? null
    : null

  // ── 로딩 ────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col h-screen">
        <div
          style={{ background: 'linear-gradient(135deg,#002D72 0%,#00843D 100%)', height: 46 }}
          className="flex items-center px-4 shrink-0"
        >
          <span className="text-white text-sm font-bold">ELRI Sentinel · 로딩 중...</span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 text-[#6B7C93]">
            <div className="w-8 h-8 border-2 border-[#002D72] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm">Supabase 데이터 로드 중...</span>
          </div>
        </div>
      </div>
    )
  }

  // ── 에러 ────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex flex-col h-screen">
        <div
          style={{ background: 'linear-gradient(135deg,#002D72 0%,#00843D 100%)', height: 46 }}
          className="flex items-center px-4 shrink-0"
        >
          <span className="text-white text-sm font-bold">ELRI Sentinel</span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="bg-white rounded-xl p-8 text-center shadow max-w-sm">
            <div className="text-2xl mb-2">⚠️</div>
            <div className="text-sm font-semibold text-[#C8102E] mb-1">데이터 로드 실패</div>
            <div className="text-xs text-[#6B7C93] mb-4">{error}</div>
            <div className="text-xs text-[#8A9BB0]">
              .env.local 파일의 Supabase 키를 확인하세요
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── 정상 렌더 ────────────────────────────────────────────
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <Header latest={latest} onRefresh={refresh} refreshing={loading} />

      {/* Tab nav */}
      <TabNav active={activeTab} onChange={setActiveTab} />

      {/* Page content (scrollable) */}
      <main className="flex-1 overflow-y-auto">
        {activeTab === 0 && (
          <Page1
            monthly={monthly}
            latest={latest}
            heatmap={heatmap}
            alerts={alerts}
            latestRelIdx={latestRelIdx}
            onSelectMonth={setSelectedYM}
          />
        )}
        {activeTab === 1 && (
          <Page2
            monthly={monthly}
            countryShare={countryShare}
            annualSummary={annualSummary}
          />
        )}
        {activeTab === 2 && (
          <Page3
            intlPrice={intlPrice}
            relativeIndex={relativeIndex}
          />
        )}
      </main>

      {/* Drilldown modal */}
      {selectedMonth && (
        <DrilldownPanel
          data={selectedMonth}
          onClose={() => setSelectedYM(null)}
        />
      )}
    </div>
  )
}
