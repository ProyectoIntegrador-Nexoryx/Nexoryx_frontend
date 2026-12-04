import { motion } from 'motion/react'
import { useId } from 'react'
import { Check } from 'lucide-react'
import { AVATARS, Avatar } from '../../components/Avatar'

/** Accessible avatar gallery: a native radio group, arrow keys move between options. */
export function AvatarPicker({
  value,
  onChange,
  error,
  googlePhotoUrl,
  size = 'lg',
  id = 'reg-avatar',
}: {
  value: number | null
  onChange: (v: number) => void
  error?: string
  googlePhotoUrl?: string | null
  size?: 'lg' | 'md'
  id?: string
}) {
  const name = useId()
  const errId = `${name}-err`
  return (
    <fieldset id={id} aria-describedby={error ? errId : undefined}>
      <legend className="mb-3 text-[0.95rem] font-semibold">Avatar</legend>
      <div className={`grid gap-3 ${size === 'lg' ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-8'}`}>
        {googlePhotoUrl && (
          <label className="group relative block cursor-pointer">
            <input type="radio" name={name} value={-1} checked={value === -1} onChange={() => onChange(-1)} className="peer sr-only" aria-label="Tu foto de Google" />
            <motion.span
              whileHover={{ y: -4, rotate: -3 }}
              whileTap={{ scale: 0.92 }}
              animate={value === -1 ? { scale: 1.04 } : { scale: 1 }}
              className={`relative block aspect-square rounded-full p-1 transition-shadow peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cobalt ${value === -1 ? 'shadow-[0_0_0_3px_var(--color-ink)]' : 'shadow-[0_0_0_1.5px_var(--color-line)] group-hover:shadow-[0_0_0_1.5px_var(--color-ink)]'}`}
            >
              <img src={googlePhotoUrl} alt="" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" />
              {value === -1 && <span className="absolute -right-0.5 -top-0.5 grid h-7 w-7 place-items-center rounded-full bg-tomato text-white ring-2 ring-paper" aria-hidden="true"><Check size={16} strokeWidth={3} /></span>}
            </motion.span>
            <span className="sr-only">Tu foto de Google</span>
          </label>
        )}
        {AVATARS.map((a, i) => {
          const checked = value === i
          return (
            <label key={i} className="group relative block cursor-pointer">
              <input
                type="radio"
                name={name}
                value={i}
                checked={checked}
                onChange={() => onChange(i)}
                className="peer sr-only"
                aria-label={a.label}
              />
              <motion.span
                whileHover={{ y: -4, rotate: i % 2 ? 3 : -3 }}
                whileTap={{ scale: 0.92 }}
                animate={checked ? { scale: 1.04 } : { scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                className={`relative block aspect-square rounded-full p-1 transition-shadow peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cobalt ${
                  checked ? 'shadow-[0_0_0_3px_var(--color-ink)]' : 'shadow-[0_0_0_1.5px_var(--color-line)] group-hover:shadow-[0_0_0_1.5px_var(--color-ink)]'
                }`}
              >
                <Avatar id={i} size={120} className="h-full w-full" />
                {checked && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 600, damping: 20 }}
                    className="absolute -right-0.5 -top-0.5 grid h-7 w-7 place-items-center rounded-full bg-tomato text-white ring-2 ring-paper"
                    aria-hidden="true"
                  >
                    <Check size={16} strokeWidth={3} />
                  </motion.span>
                )}
              </motion.span>
            </label>
          )
        })}
      </div>
      {error && (
        <p id={errId} className="mt-3 text-[0.9rem] font-medium text-tomato-deep" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}
