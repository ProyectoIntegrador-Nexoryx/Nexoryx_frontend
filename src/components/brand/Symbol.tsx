import { motion } from 'motion/react'

/**
 * The NEXORYX symbol — "El nexo".
 * Two learners lean into each other; their bodies cross into an X.
 * Where the two riso plates overprint, a third colour appears: the meeting point.
 */
export function Symbol({
  size = 40,
  tone = 'color',
  animate = false,
  className = '',
}: {
  size?: number
  tone?: 'color' | 'light' | 'ink'
  animate?: boolean
  className?: string
}) {
  const a = tone === 'color' ? '#d9472b' : tone === 'light' ? '#f3b53f' : '#1e1b2e'
  const b = tone === 'color' ? '#2d44c8' : tone === 'light' ? '#f5efe4' : '#1e1b2e'
  const blend = tone === 'color' ? 'multiply' : 'normal'
  const draw = animate
    ? { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.9, ease: [0.65, 0, 0.35, 1] as const } }
    : {}
  const pop = (d: number) =>
    animate
      ? { initial: { scale: 0 }, animate: { scale: 1 }, transition: { delay: d, type: 'spring' as const, stiffness: 420, damping: 16 } }
      : {}
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <g style={{ mixBlendMode: blend }}>
        <motion.path d="M20.5 26 C 25 37, 35 45, 47 56" fill="none" stroke={a} strokeWidth="10" strokeLinecap="round" {...draw} />
        <motion.circle cx="18.5" cy="14" r="7.5" fill={a} style={{ transformBox: 'view-box', transformOrigin: '18.5px 14px' }} {...pop(0.55)} />
      </g>
      <g style={{ mixBlendMode: blend }}>
        <motion.path d="M43.5 26 C 39 37, 29 45, 17 56" fill="none" stroke={b} strokeWidth="10" strokeLinecap="round" {...draw} />
        <motion.circle cx="45.5" cy="14" r="7.5" fill={b} style={{ transformBox: 'view-box', transformOrigin: '45.5px 14px' }} {...pop(0.7)} />
      </g>
    </svg>
  )
}

export function Wordmark({ className = '', light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Symbol size={34} tone={light ? 'light' : 'color'} />
      <span
        className={`font-display text-[1.35rem] font-extrabold tracking-[-0.03em] ${light ? 'text-paper' : 'text-ink'}`}
        style={{ fontVariationSettings: "'wdth' 82" }}
      >
        nexoryx
      </span>
    </span>
  )
}
