'use client'

import type { ElriMonthly, HeatmapData } from '@/lib/types'
import KpiCards from '@/components/KpiCards'
import GaugeChart from '@/components/GaugeChart'
import ContribBars from '@/components/ContribBars'
import ElriTrend from '@/components/charts/ElriTrend'
import Heatmap from '@/components/Heatmap'
import AlertTable from '@/components/AlertTable'

interface Props {
  monthly: ElriMonthly[]
  latest: ElriMonthly | null
  heatmap: HeatmapData
  alerts: ElriMonthly[]
  latestRelIdx: number | null
  onSelectMonth: (ym: string) => void
}

export default function Page1({
  monthly, latest, heatmap, alerts, latestRelIdx, onSelectMonth,
}: Props) {
  if (!latest) return null

  const prevElri = monthly.length >= 2
    ? monthly[monthly.length - 2]?.elri
    : null

  return (
    <div className="p-3 flex flex-col gap-2">
      {/* Main 2-col grid */}
      <div className="grid gap-2 items-stretch" style={{ gridTemplateColumns: '2fr 1fr' }}>
        {/* Left column */}
        <div className="flex flex-col gap-2 h-full">
          <KpiCards latest={latest} latestRelIdx={latestRelIdx} prevElri={prevElri} />
          <div className="flex-1 min-h-0">
            <ElriTrend monthly={monthly} onSelectMonth={onSelectMonth} fillHeight />
          </div>
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-2">
          <GaugeChart value={latest.elri} alertLevel={latest.alert_level} />
          <ContribBars data={latest} />
        </div>
      </div>

      {/* Bottom 2-col grid */}
      <div className="grid gap-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <Heatmap data={heatmap} onSelect={onSelectMonth} />
        <AlertTable alerts={alerts} onSelect={row => onSelectMonth(row.year_month)} />
      </div>
    </div>
  )
}
