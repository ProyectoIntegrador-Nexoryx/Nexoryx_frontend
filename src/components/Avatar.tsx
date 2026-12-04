import { useId } from "react"

// Custom illustrated avatar set — eight study companions drawn with the riso palette.
type Hair = 'short' | 'bob' | 'long' | 'curly' | 'bun' | 'fringe' | 'ponytail' | 'beanie'
type Spec = { bg: string; skin: string; hair: Hair; hairColor: string; shirt: string; glasses?: boolean; label: string }

export const AVATARS: Spec[] = [
  { bg: '#c9d0f5', skin: '#c98b62', hair: 'short', hairColor: '#2a1f1a', shirt: '#2d44c8', label: 'Pelo corto, camiseta azul' },
  { bg: '#9cc3a4', skin: '#f1c6a5', hair: 'bob', hairColor: '#b4512a', shirt: '#1e1b2e', label: 'Melena pelirroja' },
  { bg: '#f6c9b9', skin: '#e0a87f', hair: 'long', hairColor: '#2b1d24', shirt: '#d9472b', label: 'Pelo largo con flequillo' },
  { bg: '#fbe3a8', skin: '#8d5a3b', hair: 'curly', hairColor: '#1e1b2e', shirt: '#3d3852', label: 'Pelo rizado' },
  { bg: '#cbb9ea', skin: '#f3cfb3', hair: 'bun', hairColor: '#6b3d2a', shirt: '#2d44c8', label: 'Moño alto' },
  { bg: '#f3b53f', skin: '#efc9a0', hair: 'fringe', hairColor: '#15121f', shirt: '#d9472b', label: 'Media melena lisa' },
  { bg: '#c9d0f5', skin: '#b9774e', hair: 'ponytail', hairColor: '#2a1f1a', shirt: '#f3b53f', label: 'Coleta' },
  { bg: '#e2d6c1', skin: '#d7a27b', hair: 'beanie', hairColor: '#d9472b', shirt: '#2f6b4f', glasses: true, label: 'Gorro y gafas' },
]

function HairBack({ s }: { s: Spec }) {
  const c = s.hairColor
  if (s.hair === 'long') return <path d="M23 40 C22 22 31 17 40 17 C50 17 58 22 57 40 L59 64 L21 64 Z" fill={c} />
  if (s.hair === 'bob') return <path d="M22 42 C21 23 31 18 40 18 C50 18 59 23 58 42 C58 48 56 52 53 53 L27 53 C24 52 22 48 22 42 Z" fill={c} />
  if (s.hair === 'fringe') return <path d="M23 46 C22 24 31 18 40 18 C49 18 58 24 57 46 L57 50 L23 50 Z" fill={c} />
  if (s.hair === 'ponytail')
    return <path d="M54 30 C64 32 66 46 60 58 C58 50 55 44 51 40 Z" fill={c} />
  if (s.hair === 'bun') return <circle cx="40" cy="16" r="7.5" fill={c} />
  return null
}

function HairFront({ s }: { s: Spec }) {
  const c = s.hairColor
  switch (s.hair) {
    case 'short':
      return <path d="M24.5 37 C23.5 23 32 19 41 19 C50 19 57 24 55.5 37 C53 31 47 28 40 28.5 C33 29 27.5 31.5 24.5 37 Z" fill={c} />
    case 'long':
      return <path d="M25.5 35 C26 25 33 21 41 21 C49 21 55 25 55 34 C49 31 43 29 38 26 C35 30 30 33 25.5 35 Z" fill={c} />
    case 'bob':
    case 'fringe':
      return <path d="M25 34 C25.5 25 32 21 40 21 C48 21 54.5 25 55 34 Z" fill={c} />
    case 'curly':
      return (
        <g fill={c}>
          {[
            [26, 33], [27, 26], [32, 21], [39, 19], [46, 20], [52, 25], [55, 32], [36, 25], [44, 25],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={6.2} />
          ))}
        </g>
      )
    case 'bun':
    case 'ponytail':
      return <path d="M25 36 C24.5 24 32 20 40 20 C48 20 55.5 24 55 36 C51 30 46 27.5 40 27.5 C34 27.5 29 30 25 36 Z" fill={c} />
    case 'beanie':
      return (
        <g>
          <path d="M24 35 C24 21 32 16.5 40 16.5 C48 16.5 56 21 56 35 Z" fill={c} />
          <rect x="22.5" y="31" width="35" height="7" rx="3.5" fill="#b23a22" />
          <circle cx="40" cy="14" r="4.5" fill="#f3b53f" />
        </g>
      )
  }
}


/** The person alone (no background), in the 80×80 avatar coordinate space. */
export function AvatarFigure({ id }: { id: number }) {
  const s = AVATARS[((id % AVATARS.length) + AVATARS.length) % AVATARS.length]
  return (
    <g>
      <HairBack s={s} />
      <path d="M13 82 C13 63 26 56.5 40 56.5 C54 56.5 67 63 67 82 Z" fill={s.shirt} />
      <rect x="35" y="49" width="10" height="10" rx="4" fill={s.skin} />
      <circle cx="40" cy="38" r="15.5" fill={s.skin} />
      <HairFront s={s} />
      <circle cx="34" cy="40" r="1.9" fill="#1e1b2e" />
      <circle cx="46" cy="40" r="1.9" fill="#1e1b2e" />
      <circle cx="30.5" cy="45" r="2.6" fill="#d9472b" opacity="0.28" />
      <circle cx="49.5" cy="45" r="2.6" fill="#d9472b" opacity="0.28" />
      <path d="M36 46 Q40 49.5 44 46" fill="none" stroke="#1e1b2e" strokeWidth="1.9" strokeLinecap="round" />
      {s.glasses && (
        <g fill="none" stroke="#1e1b2e" strokeWidth="1.6">
          <circle cx="34" cy="40" r="4.6" />
          <circle cx="46" cy="40" r="4.6" />
          <path d="M38.6 40 H41.4" />
        </g>
      )}
    </g>
  )
}

export function Avatar({
  id,
  size = 48,
  ring = false,
  className = '',
  title,
}: {
  id: number
  size?: number
  ring?: boolean
  className?: string
  title?: string
}) {
  const clipId = useId().replace(/:/g, "")
  const s = AVATARS[((id % AVATARS.length) + AVATARS.length) % AVATARS.length]
  return (
    <svg
      viewBox="0 0 80 80"
      width={size}
      height={size}
      className={`shrink-0 rounded-full ${ring ? 'ring-2 ring-paper' : ''} ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <clipPath id={`av-clip-${clipId}`}>
          <circle cx="40" cy="40" r="40" />
        </clipPath>
      </defs>
      <g clipPath={`url(#av-clip-${clipId})`}>
        <rect width="80" height="80" fill={s.bg} />
        <circle cx="62" cy="16" r="14" fill="#ffffff" opacity="0.28" />
        <AvatarFigure id={id} />
      </g>
    </svg>
  )
}

/** Renders persisted paths with the exact illustrations used by registration. */
export function AvatarImage({ src, alt = "", size = 48, className = "" }: { src: string; alt?: string; size?: number; className?: string }) {
  const match = src.match(/avatar-(\d{2})\.svg$/);
  if (match) return <Avatar id={Number(match[1]) - 1} size={size} className={className} title={alt || undefined} />;
  return <img src={src} alt={alt} width={size} height={size} referrerPolicy="no-referrer" className={className} />;
}

export function AvatarStack({ ids, size = 30, max = 4 }: { ids: number[]; size?: number; max?: number }) {
  const shown = ids.slice(0, max)
  const extra = ids.length - shown.length
  return (
    <span className="flex items-center">
      {shown.map((id, i) => (
        <span key={i} className="-ml-2 first:ml-0 rounded-full ring-2 ring-paper">
          <Avatar id={id} size={size} />
        </span>
      ))}
      {extra > 0 && (
        <span
          className="-ml-2 grid place-items-center rounded-full bg-ink text-[0.72rem] font-bold text-paper ring-2 ring-paper"
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      )}
    </span>
  )
}
