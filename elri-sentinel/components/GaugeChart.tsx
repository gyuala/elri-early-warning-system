'use client'

import { useEffect, useRef } from 'react'
import { ALERT_COLORS } from '@/lib/types'

interface Props {
  value: number
  alertLevel: string
}

export default function GaugeChart({ value, alertLevel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = 140, H = 84
    canvas.width = W
    canvas.height = H
    ctx.clearRect(0, 0, W, H)

    const cx = 70, cy = 76, r = 52

    // 4 colored arc segments
    const segments: [number, number, string][] = [
      [0, 30, '#27AE60'],
      [30, 50, '#F39C12'],
      [50, 70, '#E65100'],
      [70, 100, '#C8102E'],
    ]
    segments.forEach(([lo, hi, color]) => {
      const sa = Math.PI + (lo / 100) * Math.PI
      const ea = Math.PI + (hi / 100) * Math.PI
      ctx.beginPath()
      ctx.arc(cx, cy, r, sa, ea)
      ctx.lineWidth = 11
      ctx.strokeStyle = color
      ctx.stroke()
    })

    // Needle
    const angle = Math.PI + (Math.min(value, 100) / 100) * Math.PI
    const nx = cx + Math.cos(angle) * (r - 16)
    const ny = cy + Math.sin(angle) * (r - 16)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(nx, ny)
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#fff'
    ctx.lineCap = 'round'
    ctx.stroke()

    // Center dot
    ctx.beginPath()
    ctx.arc(cx, cy, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
  }, [value])

  const alertColor = ALERT_COLORS[alertLevel] ?? '#002D72'

  return (
    <div
      style={{ background: 'linear-gradient(135deg,#002D72,#004AAD)' }}
      className="rounded-lg p-3 text-white flex flex-col items-center h-full"
    >
      <div className="text-[9px] text-white/70 mb-1.5 font-medium tracking-wide uppercase">
        ELRI 종합점수
      </div>
      <canvas ref={canvasRef} style={{ width: 140, height: 84 }} />
      <div className="text-[28px] font-bold leading-none -mt-1.5">
        {value.toFixed(1)}{' '}
        <span className="text-[11px] text-white/50">/ 100</span>
      </div>
      <span
        className="mt-1.5 px-3.5 py-1 rounded-full text-[10px] font-bold"
        style={{
          background: `${alertColor}40`,
          color: alertLevel === '우선점검' ? '#ffb3b3' : '#fff',
          border: `1px solid ${alertColor}66`,
        }}
      >
        {alertLevel === '우선점검' ? '🔴' : alertLevel === '주의' ? '🟠' : alertLevel === '관찰' ? '🟡' : '🟢'}{' '}
        {alertLevel} 단계
      </span>
      <div className="text-[8px] text-white/60 mt-1.5 text-center">
        최근 3개월 연속 이상징후 강도 상승
      </div>
    </div>
  )
}
