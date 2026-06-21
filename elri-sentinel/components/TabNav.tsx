'use client'

interface Props {
  active: number
  onChange: (i: number) => void
}

const TABS = [
  { label: '조기경보 요약',      icon: '🔴' },
  { label: '소액·다건 구조 분석', icon: '📊' },
  { label: '국제 단가 이상징후',  icon: '🌐' },
]

export default function TabNav({ active, onChange }: Props) {
  return (
    <nav
      style={{ background: '#001F52', borderBottom: '3px solid #00843D' }}
      className="flex px-3 gap-1.5 py-1.5 shrink-0"
    >
      {TABS.map(({ label, icon }, i) => (
        <button
          key={i}
          onClick={() => onChange(i)}
          style={
            active === i
              ? { background: '#fff', color: '#002D72', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }
              : { background: 'rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.75)' }
          }
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer border-none transition-all hover:bg-white/20 whitespace-nowrap"
        >
          <span className="text-[10px]">{icon}</span>
          <span
            style={{
              background: active === i ? '#002D72' : 'rgba(255,255,255,0.25)',
              color: active === i ? '#fff' : 'rgba(255,255,255,0.9)',
            }}
            className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full text-[8px] font-bold"
          >
            {i + 1}
          </span>
          {label}
        </button>
      ))}
    </nav>
  )
}
