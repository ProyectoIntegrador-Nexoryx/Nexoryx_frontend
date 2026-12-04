import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { AVATARS } from '../components/Avatar'

/**
 * "La mesa" — original SVG illustration for the NEXORYX login.
 * A round study table seen from above. Five learners have pulled up their chairs;
 * one seat is free — that seat is where the login card sits. They look at you,
 * politely close their eyes while you type your password, and smile when you arrive.
 */

export type ArtMood = 'idle' | 'email' | 'password' | 'error' | 'success'

const C = 500 // table centre
const TABLE_R = 330
const SEAT_R = 374

const LEARNERS = [
  { name: 'Mateo', subject: 'Cálculo II', avatar: 0, offset: 75 },
  { name: 'Lucía', subject: 'Historia del arte', avatar: 4, offset: 132 },
  { name: 'Aiko', subject: 'Inglés B2', avatar: 5, offset: 188 },
  { name: 'Tomás', subject: 'Algoritmos', avatar: 3, offset: 242 },
  { name: 'Inés', subject: 'Química', avatar: 1, offset: 296 },
]

const rad = (d: number) => (d * Math.PI) / 180
const polar = (angle: number, r: number) => ({ x: C + Math.cos(rad(angle)) * r, y: C + Math.sin(rad(angle)) * r })

export function TableArt({
  mood,
  seatAngle = 180,
  className = '',
}: {
  mood: ArtMood
  /** Where the free seat (the login card) is: 180 = left, 90 = bottom */
  seatAngle?: number
  className?: string
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const reduce = useReducedMotion()
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [blink, setBlink] = useState<number | null>(null)
  const seat = polar(seatAngle, SEAT_R + 60)

  useEffect(() => {
    let raf = 0
    const on = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const svg = svgRef.current
        const m = svg?.getScreenCTM()
        if (!svg || !m) return
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
        setPointer({ x: p.x, y: p.y })
      })
    }
    window.addEventListener('pointermove', on)
    return () => {
      window.removeEventListener('pointermove', on)
      cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => {
    if (reduce) return
    const id = window.setInterval(() => {
      const who = Math.floor(Math.random() * LEARNERS.length)
      setBlink(who)
      window.setTimeout(() => setBlink(null), 160)
    }, 2600)
    return () => window.clearInterval(id)
  }, [reduce])

  const target = mood === 'email' || mood === 'error' || mood === 'success' ? seat : pointer ?? seat

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1000 1000"
      className={className}
      role="img"
      aria-labelledby="table-art-title"
      overflow="visible"
    >
      <title id="table-art-title">
        Ilustración: una mesa de estudio redonda vista desde arriba, con cinco estudiantes sentados alrededor y un
        sitio libre para ti.
      </title>
      <defs>
        <pattern id="rule" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 13.5 H14" stroke="#cfc3ad" strokeWidth="1" />
        </pattern>
        <pattern id="grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0 V12 M0 12 H12" stroke="#c9d0f5" strokeWidth="1" fill="none" />
        </pattern>
      </defs>

      {/* Rug */}
      <motion.g
        initial={{ scale: 0.82, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformBox: 'view-box', transformOrigin: '500px 500px' }}
      >
        <circle cx={C} cy={C} r="478" fill="#ece3d2" />
        <circle cx={C} cy={C} r="452" fill="none" stroke="#cfc3ad" strokeWidth="2" strokeDasharray="2 12" strokeLinecap="round" />
      </motion.g>

      {/* Table, printed in two misregistered riso plates */}
      <motion.g
        initial={{ scale: 0.6, rotate: -28, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformBox: 'view-box', transformOrigin: '500px 500px' }}
      >
        <circle cx={C + 14} cy={C + 10} r={TABLE_R} fill="#d9472b" />
        <circle cx={C} cy={C} r={TABLE_R} fill="#f3b53f" />
        <motion.circle
          cx={C - 30}
          cy={C - 40}
          r="210"
          fill="#fff6dc"
          animate={{ opacity: mood === 'password' ? 0.12 : 0.55 }}
          transition={{ duration: 0.8 }}
        />
        <circle cx={C} cy={C} r={TABLE_R - 22} fill="none" stroke="#1e1b2e" strokeOpacity="0.14" strokeWidth="2" />

        <g transform={`rotate(${seatAngle - 180} 500 500)`}>
          <TableObjects mood={mood} reduce={!!reduce} />
        </g>

        {/* Your placemat — the free seat at the table */}
        <g transform={`translate(${polar(seatAngle, 248).x} ${polar(seatAngle, 248).y})`}>
          <motion.rect
            x="-58"
            y="-58"
            width="116"
            height="116"
            rx="22"
            fill="#f5efe4"
            initial={false}
            animate={{ opacity: mood === 'success' ? 1 : 0, scale: mood === 'success' ? [1, 1.12, 1] : 1 }}
            transition={{ duration: 0.6 }}
            style={{ transformBox: 'view-box', transformOrigin: '0px 0px' }}
          />
          <rect x="-58" y="-58" width="116" height="116" rx="22" fill="none" stroke="#1e1b2e" strokeWidth="3" strokeDasharray="9 8" />
          <text y="-4" textAnchor="middle" fontFamily="DM Mono, monospace" fontSize="17" fill="#1e1b2e">
            tu
          </text>
          <text y="18" textAnchor="middle" fontFamily="DM Mono, monospace" fontSize="17" fill="#1e1b2e">
            sitio
          </text>
        </g>
      </motion.g>

      {/* Learners */}
      {LEARNERS.map((l, i) => {
        const angle = seatAngle + l.offset
        return (
          <Learner
            key={l.name}
            index={i}
            angle={angle}
            learner={l}
            target={target}
            mood={mood}
            hovered={hover === i}
            blinking={blink === i}
            onHover={(h) => setHover(h ? i : null)}
          />
        )
      })}

      {/* Speech bubble while typing the password */}
      <AnimatePresence>
        {mood === 'password' && (
          <motion.g
            key="bubble"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 20 }}
            style={{ transformBox: 'view-box', transformOrigin: `${polar(seatAngle + 75, SEAT_R).x}px ${polar(seatAngle + 75, SEAT_R).y - 70}px` }}
          >
            <g transform={`translate(${polar(seatAngle + 75, SEAT_R).x - 10} ${polar(seatAngle + 75, SEAT_R).y - 118})`}>
              <rect x="-6" y="-30" width="196" height="54" rx="27" fill="#1e1b2e" />
              <path d="M30 22 L18 44 L50 22 Z" fill="#1e1b2e" />
              <text x="92" y="4" textAnchor="middle" fill="#f5efe4" fontFamily="Figtree Variable, sans-serif" fontWeight="700" fontSize="22">
                ¡No miramos!
              </text>
            </g>
          </motion.g>
        )}
      </AnimatePresence>

      {/* Celebration burst */}
      <AnimatePresence>{mood === 'success' && !reduce && <Burst />}</AnimatePresence>
    </svg>
  )
}

function TableObjects({ mood, reduce }: { mood: ArtMood; reduce: boolean }) {
  const drop = (d: number) => ({
    initial: { opacity: 0, scale: 1.35 },
    animate: { opacity: 1, scale: 1 },
    transition: { delay: 0.55 + d, duration: 0.55, ease: [0.34, 1.4, 0.64, 1] as const },
  })
  return (
    <g>
      {/* Open notebook with an integral and a curve */}
      <motion.g {...drop(0)} style={{ transformBox: 'view-box', transformOrigin: '420px 500px' }}>
        <g transform="translate(330 420) rotate(-9)">
          <rect x="8" y="10" width="250" height="170" rx="10" fill="#1e1b2e" opacity="0.18" />
          <rect x="0" y="0" width="124" height="170" rx="8" fill="#fbf8f2" />
          <rect x="126" y="0" width="124" height="170" rx="8" fill="#fbf8f2" />
          <rect x="0" y="0" width="124" height="170" rx="8" fill="url(#rule)" />
          <rect x="126" y="0" width="124" height="170" rx="8" fill="url(#grid)" />
          <path d="M124 4 V166" stroke="#cfc3ad" strokeWidth="3" />
          <motion.path
            d="M38 120 C 44 122 48 118 50 100 C 53 70 55 48 66 46 C 72 45 74 50 74 52"
            fill="none"
            stroke="#2d44c8"
            strokeWidth="5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 1.2, duration: 0.9 }}
          />
          <motion.path
            d="M80 86 h22 M80 100 h14"
            stroke="#1e1b2e"
            strokeWidth="4"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 1.7, duration: 0.5 }}
          />
          <motion.path
            d="M142 140 C 162 136 176 118 188 92 C 198 70 214 46 236 40"
            fill="none"
            stroke="#d9472b"
            strokeWidth="5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 1.45, duration: 1 }}
          />
          <circle cx="188" cy="92" r="7" fill="#1e1b2e" />
        </g>
      </motion.g>

      {/* Stack of books */}
      <motion.g {...drop(0.12)} style={{ transformBox: 'view-box', transformOrigin: '620px 330px' }}>
        <g transform="translate(560 270) rotate(14)">
          <rect x="6" y="40" width="150" height="40" rx="8" fill="#2d44c8" />
          <rect x="-4" y="18" width="142" height="36" rx="8" fill="#9cc3a4" />
          <rect x="12" y="-6" width="128" height="34" rx="8" fill="#cbb9ea" />
          <path d="M26 6 h64" stroke="#1e1b2e" strokeOpacity=".45" strokeWidth="4" strokeLinecap="round" />
          <path d="M10 36 h40" stroke="#1e1b2e" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" />
        </g>
      </motion.g>

      {/* Mug with steam */}
      <motion.g {...drop(0.22)} style={{ transformBox: 'view-box', transformOrigin: '660px 560px' }}>
        <g transform="translate(662 566)">
          <rect x="30" y="-10" width="30" height="20" rx="10" fill="#fbf8f2" />
          <circle r="42" fill="#fbf8f2" />
          <circle r="31" fill="#6b3d2a" />
          <circle cx="-8" cy="-8" r="9" fill="#a8683f" />
          {!reduce &&
            [0, 1].map((i) => (
              <motion.path
                key={i}
                d={`M${-12 + i * 22} -50 c -10 -14 10 -22 0 -40`}
                fill="none"
                stroke="#fbf8f2"
                strokeWidth="5"
                strokeLinecap="round"
                animate={{ opacity: [0, 0.9, 0], y: [8, -10, -22] }}
                transition={{ duration: 3.2, repeat: Infinity, delay: i * 1.4, ease: 'easeInOut' }}
              />
            ))}
        </g>
      </motion.g>

      {/* Pencil */}
      <motion.g {...drop(0.3)} style={{ transformBox: 'view-box', transformOrigin: '470px 660px' }}>
        <g transform="translate(400 650) rotate(-22)">
          <rect x="0" y="0" width="160" height="20" rx="4" fill="#2d44c8" />
          <rect x="0" y="0" width="22" height="20" rx="4" fill="#f6c9b9" />
          <path d="M160 0 L188 10 L160 20 Z" fill="#fbe3a8" />
          <path d="M180 7 L188 10 L180 13 Z" fill="#1e1b2e" />
        </g>
      </motion.g>

      {/* Sticky notes */}
      <motion.g {...drop(0.38)} style={{ transformBox: 'view-box', transformOrigin: '560px 470px' }}>
        <g transform="translate(560 420) rotate(8)">
          <rect width="86" height="86" rx="6" fill="#cbb9ea" />
          <path d="M14 26 h52 M14 42 h40 M14 58 h48" stroke="#1e1b2e" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" />
        </g>
      </motion.g>
      <motion.g {...drop(0.44)} style={{ transformBox: 'view-box', transformOrigin: '330px 640px' }}>
        <g transform="translate(300 610) rotate(-14)">
          <rect width="72" height="72" rx="6" fill="#f6c9b9" />
          <text x="36" y="47" textAnchor="middle" fontFamily="DM Mono, monospace" fontSize="22" fill="#b23a22">
            +C
          </text>
        </g>
      </motion.g>

      {/* Tablet */}
      <motion.g {...drop(0.5)} style={{ transformBox: 'view-box', transformOrigin: '430px 330px' }}>
        <g transform="translate(368 264) rotate(-4)">
          <rect width="132" height="96" rx="14" fill="#1e1b2e" />
          <rect x="9" y="9" width="114" height="78" rx="7" fill={mood === 'success' ? '#9cc3a4' : '#c9d0f5'} />
          <circle cx="44" cy="48" r="16" fill="#d9472b" style={{ mixBlendMode: 'multiply' }} />
          <circle cx="64" cy="48" r="16" fill="#2d44c8" style={{ mixBlendMode: 'multiply' }} />
        </g>
      </motion.g>

      {/* Little plant */}
      <motion.g {...drop(0.58)} style={{ transformBox: 'view-box', transformOrigin: '600px 700px' }}>
        <g transform="translate(600 706)">
          <ellipse cx="-22" cy="-16" rx="26" ry="12" transform="rotate(-35)" fill="#2f6b4f" />
          <ellipse cx="22" cy="-14" rx="26" ry="12" transform="rotate(30)" fill="#9cc3a4" />
          <ellipse cx="0" cy="-30" rx="12" ry="24" fill="#2f6b4f" style={{ mixBlendMode: 'multiply' }} />
          <circle r="22" fill="#d9472b" />
          <circle r="14" fill="#6b3d2a" />
        </g>
      </motion.g>
    </g>
  )
}

type L = (typeof LEARNERS)[number]

function Learner({
  index,
  angle,
  learner,
  target,
  mood,
  hovered,
  blinking,
  onHover,
}: {
  index: number
  angle: number
  learner: L
  target: { x: number; y: number }
  mood: ArtMood
  hovered: boolean
  blinking: boolean
  onHover: (h: boolean) => void
}) {
  const spec = AVATARS[learner.avatar]
  const head = polar(angle, SEAT_R)
  const out = { x: Math.cos(rad(angle)), y: Math.sin(rad(angle)) }
  const perp = { x: -out.y, y: out.x }
  const shoulder = { x: head.x + out.x * 16, y: head.y + out.y * 16 }
  const hand = (side: 1 | -1) => ({ x: head.x - out.x * 74 + perp.x * 34 * side, y: head.y - out.y * 74 + perp.y * 34 * side })
  const sh = (side: 1 | -1) => ({ x: shoulder.x + perp.x * 44 * side, y: shoulder.y + perp.y * 44 * side })

  // Eyes follow the target
  const dx = target.x - head.x
  const dy = target.y - head.y
  const len = Math.hypot(dx, dy) || 1
  const look = { x: (dx / len) * 1.4, y: (dy / len) * 1.2 }
  const closed = mood === 'password' || blinking
  const cheer = mood === 'success'
  const worried = mood === 'error'

  const S = 2.25 // avatar head scale (avatar head r=15.5 → ~35)

  return (
    <motion.g
      initial={{ opacity: 0, x: out.x * 140, y: out.y * 140 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ delay: 0.75 + index * 0.09, type: 'spring', stiffness: 120, damping: 16 }}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      style={{ cursor: 'default' }}
    >
      {/* Shoulders */}
      <ellipse
        cx={shoulder.x}
        cy={shoulder.y}
        rx="56"
        ry="30"
        fill={spec.shirt}
        transform={`rotate(${angle + 90} ${shoulder.x} ${shoulder.y})`}
      />
      {/* Arms reaching onto the table */}
      {([1, -1] as const).map((side) => {
        const s = sh(side)
        const h = hand(side)
        return (
          <g key={side}>
            <path d={`M${s.x} ${s.y} L${h.x} ${h.y}`} stroke={spec.shirt} strokeWidth="24" strokeLinecap="round" />
            <circle cx={h.x} cy={h.y} r="13" fill={spec.skin} />
          </g>
        )
      })}
      {/* Head (reuses avatar drawing) */}
      <g>
        <g transform={`translate(${head.x} ${head.y}) scale(${S}) translate(-40 -38)`}>
          <HeadDrawing spec={spec} />
          {closed ? (
            <g fill="none" stroke="#1e1b2e" strokeWidth="1.8" strokeLinecap="round">
              <path d="M31.5 40 Q34 42.5 36.5 40" />
              <path d="M43.5 40 Q46 42.5 48.5 40" />
            </g>
          ) : (
            <g fill="#1e1b2e">
              <circle cx={34 + look.x} cy={40 + look.y} r={cheer ? 2.3 : 2} />
              <circle cx={46 + look.x} cy={40 + look.y} r={cheer ? 2.3 : 2} />
            </g>
          )}
          {cheer ? (
            <path d="M35.5 45 Q40 52 44.5 45 Z" fill="#1e1b2e" />
          ) : worried ? (
            <circle cx="40" cy="47" r="1.8" fill="#1e1b2e" />
          ) : (
            <path d="M36 46 Q40 49.5 44 46" fill="none" stroke="#1e1b2e" strokeWidth="1.9" strokeLinecap="round" />
          )}
          {spec.glasses && (
            <g fill="none" stroke="#1e1b2e" strokeWidth="1.6">
              <circle cx="34" cy="40" r="4.6" />
              <circle cx="46" cy="40" r="4.6" />
            </g>
          )}
        </g>
      </g>
      {/* Name tag on hover */}
      <AnimatePresence>
        {hovered && (
          <motion.g
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            style={{ transformBox: 'view-box', transformOrigin: `${head.x}px ${head.y - 60}px`, pointerEvents: 'none' }}
          >
            <g transform={`translate(${head.x} ${head.y - 66})`}>
              <rect x="-100" y="-30" width="200" height="54" rx="14" fill="#1e1b2e" />
              <text y="-6" textAnchor="middle" fill="#f5efe4" fontFamily="Figtree Variable, sans-serif" fontWeight="800" fontSize="20">
                ¡Hola! Soy {learner.name}
              </text>
              <text y="15" textAnchor="middle" fill="#f3b53f" fontFamily="DM Mono, monospace" fontSize="14">
                {learner.subject}
              </text>
            </g>
          </motion.g>
        )}
      </AnimatePresence>
    </motion.g>
  )
}

function HeadDrawing({ spec }: { spec: (typeof AVATARS)[number] }) {
  const c = spec.hairColor
  return (
    <g>
      {spec.hair === 'long' && <path d="M23 40 C22 22 31 17 40 17 C50 17 58 22 57 40 L58 56 C50 60 30 60 22 56 Z" fill={c} />}
      {spec.hair === 'bob' && <path d="M22 42 C21 23 31 18 40 18 C50 18 59 23 58 42 C58 48 56 52 53 53 L27 53 C24 52 22 48 22 42 Z" fill={c} />}
      {spec.hair === 'fringe' && <path d="M23 46 C22 24 31 18 40 18 C49 18 58 24 57 46 C52 50 28 50 23 46 Z" fill={c} />}
      {spec.hair === 'ponytail' && <path d="M54 30 C64 32 66 46 60 58 C58 50 55 44 51 40 Z" fill={c} />}
      {spec.hair === 'bun' && <circle cx="40" cy="16" r="7.5" fill={c} />}
      <circle cx="40" cy="38" r="15.5" fill={spec.skin} />
      <circle cx="30.5" cy="45" r="2.6" fill="#d9472b" opacity="0.3" />
      <circle cx="49.5" cy="45" r="2.6" fill="#d9472b" opacity="0.3" />
      {spec.hair === 'short' && <path d="M24.5 37 C23.5 23 32 19 41 19 C50 19 57 24 55.5 37 C53 31 47 28 40 28.5 C33 29 27.5 31.5 24.5 37 Z" fill={c} />}
      {spec.hair === 'long' && <path d="M25.5 35 C26 25 33 21 41 21 C49 21 55 25 55 34 C49 31 43 29 38 26 C35 30 30 33 25.5 35 Z" fill={c} />}
      {(spec.hair === 'bob' || spec.hair === 'fringe') && <path d="M25 34 C25.5 25 32 21 40 21 C48 21 54.5 25 55 34 Z" fill={c} />}
      {spec.hair === 'curly' &&
        [[26, 33], [27, 26], [32, 21], [39, 19], [46, 20], [52, 25], [55, 32], [36, 25], [44, 25]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={6.2} fill={c} />
        ))}
      {(spec.hair === 'bun' || spec.hair === 'ponytail') && (
        <path d="M25 36 C24.5 24 32 20 40 20 C48 20 55.5 24 55 36 C51 30 46 27.5 40 27.5 C34 27.5 29 30 25 36 Z" fill={c} />
      )}
    </g>
  )
}

function Burst() {
  const bits = Array.from({ length: 16 }, (_, i) => i)
  const colors = ['#d9472b', '#2d44c8', '#f3b53f', '#9cc3a4', '#cbb9ea', '#1e1b2e']
  return (
    <g>
      {bits.map((i) => {
        const a = (i / bits.length) * 360 + 10
        const d = 260 + (i % 3) * 70
        const p = polar(a, d)
        return (
          <motion.g
            key={i}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.2, rotate: 0 }}
            animate={{ x: p.x - C, y: p.y - C, opacity: [1, 1, 0], scale: 1, rotate: 180 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformBox: 'view-box', transformOrigin: '500px 500px' }}
          >
            {i % 3 === 0 ? (
              <circle cx={C} cy={C} r="12" fill={colors[i % colors.length]} />
            ) : i % 3 === 1 ? (
              <rect x={C - 12} y={C - 5} width="24" height="10" rx="5" fill={colors[i % colors.length]} />
            ) : (
              <path d={`M${C} ${C - 13} L${C + 12} ${C + 9} L${C - 12} ${C + 9} Z`} fill={colors[i % colors.length]} />
            )}
          </motion.g>
        )
      })}
    </g>
  )
}
