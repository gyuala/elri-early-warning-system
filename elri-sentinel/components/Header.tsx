'use client'

import type { ElriMonthly } from '@/lib/types'

interface Props {
  latest: ElriMonthly | null
  onRefresh?: () => void
  refreshing?: boolean
}

/** 등대 로고 SVG — 업로드 이미지와 동일한 디자인 */
function LighthouseLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size} height={size}
      viewBox="0 0 80 80"
      xmlns="http://www.w3.org/2000/svg"
      style={{ flexShrink: 0 }}
    >
      {/* 배경 */}
      <rect width="80" height="80" rx="10" fill="#0D2044" />

      {/* 등대 몸체 */}
      <rect x="33" y="22" width="14" height="30" rx="2" fill="#e8edf5" />
      {/* 줄무늬 */}
      <rect x="33" y="30" width="14" height="4" fill="#c8d0e0" />
      <rect x="33" y="40" width="14" height="4" fill="#c8d0e0" />

      {/* 등대 상부 하우징 */}
      <rect x="30" y="16" width="20" height="8" rx="2" fill="#d0d8ea" />
      {/* 등 */}
      <rect x="35" y="18" width="10" height="4" rx="1" fill="#F5C518" />

      {/* 빛 줄기 */}
      <polygon points="45,20 72,8 72,18 45,22" fill="#F5C518" opacity="0.85" />
      <polygon points="45,20 70,6 72,8 45,22" fill="#FFE066" opacity="0.5" />

      {/* 등대 기단 */}
      <rect x="29" y="52" width="22" height="4" rx="1" fill="#c8d0e0" />

      {/* 파도 */}
      <path
        d="M8 64 Q18 59 28 64 Q38 69 48 64 Q58 59 72 64"
        stroke="#5B9BD5" strokeWidth="3" fill="none" strokeLinecap="round"
      />
      <path
        d="M8 70 Q18 65 28 70 Q38 75 48 70 Q58 65 72 70"
        stroke="#3A7BBF" strokeWidth="2.5" fill="none" strokeLinecap="round"
        opacity="0.75"
      />

      {/* ELRI 텍스트 */}
      <text
        x="40" y="57"
        textAnchor="middle"
        fill="white"
        fontSize="7"
        fontWeight="800"
        fontFamily="Arial, sans-serif"
        letterSpacing="1"
      >
        ELRI
      </text>
    </svg>
  )
}

export default function Header({ latest, onRefresh, refreshing }: Props) {
  const alertLevel = latest?.alert_level ?? '—'
  const updatedDate = latest?.year_month
    ? `${latest.year_month.slice(0, 4)}년 ${parseInt(latest.year_month.slice(5, 7))}월`
    : '—'
  const isHighAlert = alertLevel === '우선점검' || alertLevel === '주의'

  return (
    <header
      style={{ background: '#002D72', height: '60px', padding: '0 16px' }}
      className="flex items-center justify-between shrink-0"
    >
      {/* Left — 로고 + 타이틀 */}
      <div className="flex items-center gap-3">
        <LighthouseLogo size={46} />

        <div className="flex flex-col justify-center">
          {/* 메인 타이틀 */}
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: '#fff',
              letterSpacing: '0.04em',
              lineHeight: 1.1,
              fontFamily: 'Georgia, "Times New Roman", serif',
            }}
          >
            ELRI{' '}
            <span style={{ color: '#90CDF4', fontFamily: 'inherit' }}>Sentinel</span>
          </div>
          {/* 서브타이틀 — 심사위원 필요 정보만 */}
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 2 }}>
            HS 6404 · 전자상거래 저가·다건 수입 이상징후 조기경보
          </div>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2.5">
        <div className="text-right" style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)' }}>
          최종 업데이트<br />
          <strong style={{ color: '#fff', fontSize: 12 }}>{updatedDate}</strong>
        </div>

        {/* 새로고침 */}
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={refreshing}
            title="데이터 새로고침"
            style={{
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.25)',
              width: 28, height: 28,
              borderRadius: '50%',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: '#fff',
              opacity: refreshing ? 0.5 : 1,
              transition: 'background 0.15s',
            }}
          >
            <svg
              width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
              strokeLinejoin="round"
              className={refreshing ? 'animate-spin' : ''}
            >
              <path d="M23 4v6h-6" />
              <path d="M1 20v-6h6" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
          </button>
        )}

        {/* 경보 배지 */}
        <span
          style={{
            background: isHighAlert ? 'rgba(200,16,46,0.25)' : 'rgba(255,255,255,0.12)',
            border: `1px solid ${isHighAlert ? 'rgba(200,16,46,0.5)' : 'rgba(255,255,255,0.25)'}`,
            color: '#fff',
            padding: '3px 12px',
            borderRadius: 20,
            fontSize: 10.5,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          {isHighAlert ? '🔴' : '🟡'} {alertLevel}
        </span>
      </div>
    </header>
  )
}
