'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  content: string
}

const TOOLTIP_W = 215

export default function Tooltip({ content }: Props) {
  const [pos, setPos] = useState<{ x: number; y: number; bottom: number } | null>(null)
  const [mounted, setMounted] = useState(false)
  const spanRef = useRef<HTMLSpanElement>(null)

  useEffect(() => { setMounted(true) }, [])

  // 클릭 외부 감지 → 닫기
  const handleOutside = useCallback((e: MouseEvent | TouchEvent) => {
    if (spanRef.current && !spanRef.current.contains(e.target as Node)) {
      setPos(null)
    }
  }, [])

  useEffect(() => {
    if (pos) {
      document.addEventListener('mousedown', handleOutside)
      document.addEventListener('touchstart', handleOutside)
    } else {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
    }
  }, [pos, handleOutside])

  function handleClick(e: React.MouseEvent | React.TouchEvent) {
    e.stopPropagation()
    if (pos) {
      setPos(null)
      return
    }
    const rect = spanRef.current?.getBoundingClientRect()
    if (!rect) return
    setPos({ x: rect.left + rect.width / 2, y: rect.top, bottom: rect.bottom })
  }

  const tipLeft = pos
    ? Math.max(8, Math.min(pos.x - TOOLTIP_W / 2, window.innerWidth - TOOLTIP_W - 8))
    : 0
  const tailLeft = pos ? pos.x - tipLeft - 5 : 0
  // 위에 공간이 충분한지 확인 (툴팁 예상 높이 ~160px)
  const showBelow = pos ? pos.y < 170 : false

  const tooltipEl = pos ? (
    <div
      style={{
        position: 'fixed',
        top: showBelow ? pos.bottom + 8 : pos.y - 8,
        left: tipLeft,
        transform: showBelow ? 'none' : 'translateY(-100%)',
        width: TOOLTIP_W,
        background: '#EBF8FF',
        color: '#1A365D',
        fontSize: 9,
        lineHeight: 1.75,
        padding: '8px 11px',
        borderRadius: 8,
        whiteSpace: 'pre-line',
        zIndex: 9999,
        boxShadow: '0 4px 16px rgba(0,100,200,0.18)',
        border: '1px solid #90CDF4',
        pointerEvents: 'none',
      }}
    >
      {content}
      <div
        style={{
          position: 'absolute',
          ...(showBelow
            ? { bottom: '100%', borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderBottom: '5px solid #90CDF4' }
            : { top: '100%', borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderTop: '5px solid #90CDF4' }
          ),
          left: tailLeft,
          width: 0,
          height: 0,
        }}
      />
    </div>
  ) : null

  return (
    <>
      <span
        ref={spanRef}
        onClick={handleClick}
        onTouchEnd={handleClick}
        style={{
          width: 14,
          height: 14,
          background: '#CBD5E0',
          color: '#4A5568',
          borderRadius: '50%',
          fontSize: 9,
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          flexShrink: 0,
          userSelect: 'none',
        }}
      >
        i
      </span>

      {mounted && tooltipEl && createPortal(tooltipEl, document.body)}
    </>
  )
}
