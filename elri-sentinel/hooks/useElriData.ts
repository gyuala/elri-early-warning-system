'use client'

import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import type {
  ElriMonthly, CountryShare, IntlPrice,
  AnnualSummary, HeatmapData, RelativeIndex,
} from '@/lib/types'
import { elriLabel } from '@/lib/types'

interface ElriData {
  loading: boolean
  error: string | null
  refresh: () => void
  // Raw tables
  monthly: ElriMonthly[]
  countryShare: CountryShare[]
  intlPrice: IntlPrice[]
  // Derived
  latest: ElriMonthly | null
  heatmap: HeatmapData
  alerts: ElriMonthly[]       // 우선점검 발령 이력
  annualSummary: AnnualSummary[]
  relativeIndex: RelativeIndex[]
  latestRelIdx: number | null
}

export function useElriData(): ElriData {
  const [tick, setTick] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [monthly, setMonthly] = useState<ElriMonthly[]>([])
  const [countryShare, setCountryShare] = useState<CountryShare[]>([])
  const [intlPrice, setIntlPrice] = useState<IntlPrice[]>([])

  const refresh = useCallback(() => {
    setLoading(true)
    setError(null)
    setTick(t => t + 1)
  }, [])

  useEffect(() => {
    async function fetchAll() {
      try {
        const [mRes, cRes, iRes] = await Promise.all([
          supabase.from('elri_monthly').select('*').order('year_month'),
          supabase.from('country_share').select('*').order('year').order('rank'),
          supabase.from('intl_price').select('*').order('year'),
        ])
        if (mRes.error) throw new Error(mRes.error.message)
        if (cRes.error) throw new Error(cRes.error.message)
        if (iRes.error) throw new Error(iRes.error.message)

        setMonthly(mRes.data as ElriMonthly[])
        setCountryShare(cRes.data as CountryShare[])
        setIntlPrice(iRes.data as IntlPrice[])
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : '데이터 로드 실패')
      } finally {
        setLoading(false)
      }
    }
    fetchAll()
  }, [tick])

  // ── 파생 계산 ────────────────────────────────────────────

  const latest = monthly.length > 0 ? monthly[monthly.length - 1] : null

  // Heatmap: { 2021: [v1..v12], 2022: [...], ... }
  const heatmap: HeatmapData = {}
  const years = [2021, 2022, 2023, 2024, 2025, 2026]
  years.forEach(yr => { heatmap[yr] = Array(12).fill(null) })
  monthly.forEach(d => {
    if (heatmap[d.year]) heatmap[d.year][d.month - 1] = d.elri
  })

  // 우선점검 이력 (ELRI 내림차순)
  const alerts = monthly
    .filter(d => d.alert_level === '우선점검')
    .sort((a, b) => b.elri - a.elri)

  // 연도별 집계
  const annualSummary: AnnualSummary[] = years
    .map(yr => {
      const rows = monthly.filter(d => d.year === yr)
      if (rows.length === 0) return null

      // country_share에서 중국 비중 (연간 데이터)
      const cn = countryShare.find(c => c.year === yr && c.country_code === 'CN')

      const maxElri = Math.max(...rows.map(r => r.elri))
      const avgPrice = rows.reduce((s, r) => s + (r.cnt_per_amt || 0), 0) / rows.length

      // 전체 건수: elri_monthly.ecom_cnt 연간 합산 (만건)
      const totalEcomCnt = rows.reduce((s, r) => s + (r.ecom_cnt ?? 0), 0)

      return {
        year: yr,
        totalCnt: Math.round(totalEcomCnt / 10000),
        cnCntRatio: cn ? cn.cnt_ratio : (rows[rows.length - 1]?.cn_cnt_ratio ?? 0),
        avgPrice: Math.round(avgPrice * 10) / 10,
        totalAmt: Math.round(rows.reduce((s, r) => s + (r.ecom_amt ?? 0), 0) / 1_000_000),
        cnAmtRatio: cn ? cn.amt_ratio : (rows[rows.length - 1]?.cn_amt_ratio ?? 0),
        maxElri: Math.round(maxElri * 10) / 10,
        alertLabel: elriLabel(maxElri),
      } as AnnualSummary
    })
    .filter(Boolean) as AnnualSummary[]

  // 국제 단가 동조성 지수 (중국 수출 미러통계 기준, 각 국가 / 3국 평균)
  const intlYears = [...new Set(intlPrice.map(d => d.year))].sort()
  const relativeIndex: RelativeIndex[] = intlYears.map(yr => {
    const byReporter = Object.fromEntries(
      intlPrice.filter(d => d.year === yr).map(d => [d.reporter, d.unit_price])
    )
    const korea = byReporter['Korea'] ?? byReporter['한국'] ?? 0
    const japan = byReporter['Japan'] ?? byReporter['일본'] ?? 0
    const usa   = byReporter['USA']   ?? byReporter['미국'] ?? 0
    const all = [korea, japan, usa].filter(v => v > 0)
    const avgAll = all.length > 0 ? all.reduce((a, b) => a + b, 0) / all.length : 0
    const ratio = (v: number) => avgAll > 0 ? Math.round((v / avgAll) * 100) / 100 : 0
    return {
      year: yr,
      korea: ratio(korea),
      japan: ratio(japan),
      usa:   ratio(usa),
      germany: 0,
      index: ratio(korea),   // 한국의 상대지수 (1.0에 근사하면 국제 동조)
    }
  })

  const latestRelIdx = relativeIndex.length > 0
    ? relativeIndex[relativeIndex.length - 1].index
    : null

  return {
    loading, error, refresh,
    monthly, countryShare, intlPrice,
    latest, heatmap, alerts, annualSummary, relativeIndex, latestRelIdx,
  }
}
