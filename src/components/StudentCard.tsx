import { AnimatePresence, motion } from 'motion/react'
import { Avatar } from './Avatar'
import { Symbol } from './brand/Symbol'

/** The NEXORYX student card — the identity object that registration "prints". */
export function StudentCard({
  firstName,
  lastName,
  username,
  email,
  avatar,
  stamped = false,
  step,
  compact = false,
}: {
  firstName: string
  lastName: string
  username: string
  email: string
  avatar: number | string | null
  stamped?: boolean
  step?: number
  compact?: boolean
}) {
  const name = [firstName, lastName].filter(Boolean).join(' ')
  const bars = (username || 'nexoryx').split('').map((c) => (c.charCodeAt(0) % 4) + 1)
  return (
    <motion.div
      layout
      className={`relative flex w-full flex-col overflow-hidden rounded-[26px] bg-ink text-paper ${compact ? 'p-5' : 'p-6 sm:p-8'}`}
      style={{ aspectRatio: compact ? undefined : '1.58 / 1' }}
      aria-label="Vista previa de tu carnet"
      role="group"
    >
      {/* riso plates */}
      <div className="pointer-events-none absolute -right-20 -top-24 h-60 w-60 rounded-full bg-tomato" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-8 top-4 h-28 w-28 rounded-full bg-sun mix-blend-multiply" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-[-60px] right-[22%] h-32 w-32 rounded-full border-[10px] border-cobalt" aria-hidden="true" />

      <div className="relative flex flex-1 flex-col">
        <div className="flex items-center gap-2.5">
          <Symbol size={28} tone="light" />
          <span className="font-mono text-[0.72rem] uppercase tracking-[0.18em] text-paper/80">Carnet de estudio</span>
        </div>

        <div className={`flex items-end gap-5 ${compact ? 'mt-5' : 'mt-auto'}`}>
          <div className="relative shrink-0">
            <AnimatePresence mode="popLayout">
              {avatar === null ? (
                <motion.div
                  key="empty"
                  exit={{ scale: 0.6, opacity: 0 }}
                  className={`grid place-items-center rounded-full border-2 border-dashed border-paper/40 ${compact ? 'h-16 w-16' : 'h-[clamp(72px,9vw,108px)] w-[clamp(72px,9vw,108px)]'}`}
                >
                  <span className="font-mono text-[0.7rem] text-paper/60">foto</span>
                </motion.div>
              ) : (
                <motion.div
                  key={avatar}
                  initial={{ scale: 0.4, rotate: -20, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 18 }}
                  className="rounded-full ring-4 ring-paper"
                >
                  {typeof avatar === 'string' ? (
                    <img src={avatar} alt="" referrerPolicy="no-referrer" className={`rounded-full object-cover ${compact ? 'h-16 w-16' : 'h-[clamp(72px,9vw,108px)] w-[clamp(72px,9vw,108px)]'}`} />
                  ) : (
                    <Avatar id={avatar} size={compact ? 64 : 108} className={compact ? '' : 'h-[clamp(72px,9vw,108px)] w-[clamp(72px,9vw,108px)]'} />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="min-w-0 max-w-[70%] pb-1">
            <p
              className={`font-display font-bold leading-[1.02] ${compact ? 'text-[1.4rem]' : 'text-[clamp(1.5rem,2.6vw,2.3rem)]'} ${name ? '' : 'text-paper/40'}`}
              style={{ fontVariationSettings: "'wdth' 86" }}
            >
              {name || 'Tu nombre aquí'}
            </p>
            <p className={`mt-1.5 truncate font-mono text-[0.95rem] ${username ? 'text-sun' : 'text-paper/40'}`}>
              @{username || 'usuario'}
            </p>
          </div>
        </div>

        <div className={`relative flex items-end justify-between gap-4 border-t border-paper/15 ${compact ? 'mt-5 pt-4' : 'mt-6 pt-5'}`}>
          <div className="min-w-0">
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-paper/60">Correo</p>
            <p className={`truncate text-[0.95rem] ${email ? 'text-paper' : 'text-paper/40'}`}>{email || '—'}</p>
          </div>
          <div className="flex h-8 shrink-0 items-end gap-[3px]" aria-hidden="true">
            {bars.slice(0, 18).map((w, i) => (
              <motion.span key={i} layout className="block h-full bg-paper/85" style={{ width: w }} />
            ))}
          </div>
        </div>
      </div>

      {typeof step === 'number' && (
        <p className="sr-only" aria-live="polite">
          Paso {step} de 3
        </p>
      )}

      <AnimatePresence>
        {stamped && (
          <motion.div
            initial={{ scale: 2.6, opacity: 0, rotate: -24 }}
            animate={{ scale: 1, opacity: 1, rotate: -12 }}
            transition={{ type: 'spring', stiffness: 520, damping: 18 }}
            className="absolute right-[8%] top-[30%] rounded-2xl border-[5px] border-sun px-5 py-2 font-display text-[clamp(1.6rem,3vw,2.4rem)] font-extrabold uppercase tracking-wider text-sun"
            style={{ fontVariationSettings: "'wdth' 80" }}
            aria-hidden="true"
          >
            ¡Dentro!
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
