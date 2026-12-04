import { motion } from 'motion/react'

// Each room gets a deterministic riso "stamp" generated from its name —
// so every space on the table has its own little emblem.
const COLORS = ['#d9472b', '#2d44c8', '#f3b53f', '#9cc3a4', '#cbb9ea']

function hash(str: string) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

type Shape = 'circle' | 'half' | 'quarter' | 'tri' | 'pill' | 'ring'
const SHAPES: Shape[] = ['circle', 'half', 'quarter', 'tri', 'pill', 'ring']

function ShapeEl({ kind, color, rot }: { kind: Shape; color: string; rot: number }) {
  const t = `rotate(${rot} 32 32)`
  switch (kind) {
    case 'circle':
      return <circle cx="32" cy="32" r="20" fill={color} />
    case 'half':
      return <path d="M10 34 A22 22 0 0 1 54 34 Z" fill={color} transform={t} />
    case 'quarter':
      return <path d="M12 52 L12 12 A40 40 0 0 1 52 52 Z" fill={color} transform={t} />
    case 'tri':
      return <path d="M32 9 L55 51 L9 51 Z" fill={color} transform={t} strokeLinejoin="round" />
    case 'pill':
      return <rect x="10" y="22" width="44" height="20" rx="10" fill={color} transform={t} />
    case 'ring':
      return <circle cx="32" cy="32" r="16" fill="none" stroke={color} strokeWidth="9" />
  }
}

export function RoomStamp({ name, size = 56, className = '' }: { name: string; size?: number; className?: string }) {
  const h = hash(name.trim().toLowerCase() || 'nexoryx')
  const a = SHAPES[h % SHAPES.length]
  const b = SHAPES[(h >>> 4) % SHAPES.length]
  const ca = COLORS[(h >>> 8) % COLORS.length]
  let cb = COLORS[(h >>> 12) % COLORS.length]
  if (cb === ca) cb = COLORS[(COLORS.indexOf(ca) + 2) % COLORS.length]
  const ra = ((h >>> 16) % 4) * 90
  const rb = ((h >>> 20) % 4) * 90 + 45
  const dx = ((h >>> 24) % 9) - 4
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={className}>
      <motion.g key={`${a}${ca}${ra}`} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ transformBox: 'view-box', transformOrigin: '32px 32px' }}>
        <ShapeEl kind={a} color={ca} rot={ra} />
      </motion.g>
      <g transform={`translate(${dx} ${-dx / 2}) scale(0.78) translate(9 9)`} style={{ mixBlendMode: 'multiply' }}>
        <motion.g
          key={`${b}${cb}${rb}`}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.05 }}
          style={{ transformBox: 'view-box', transformOrigin: '32px 32px' }}
        >
          <ShapeEl kind={b} color={cb} rot={rb} />
        </motion.g>
      </g>
    </svg>
  )
}
