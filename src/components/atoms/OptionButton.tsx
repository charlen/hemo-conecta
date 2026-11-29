import { ButtonHTMLAttributes } from 'react'

/*
 * Selected state must be obvious at a glance (Titan #930): thick primary border, tinted
 * background, bold dark-blue text and a filled check mark; unselected stays neutral with
 * an empty circle. Explicit hex values are used because Tailwind 4 does not generate the
 * `primary` color from tailwind.config.js. The same border width in both states avoids
 * layout shift.
 */
const base =
  'flex items-center rounded-2xl border-[3px] text-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2'
const sizes = {
  /** Screening answers: full-width rows. */
  regular: 'gap-4 min-h-[72px] w-full px-5 py-4 text-left',
  /**
   * Short labels in a dense grid (blood type, Titan #815): check above the label on narrow
   * screens (4 per row fit a phone), beside it from `sm` on. Still at least 56px tall.
   */
  compact: 'flex-col justify-center gap-1 min-h-[72px] w-full px-1 py-2 text-center sm:flex-row sm:gap-3 sm:min-h-[64px] sm:px-4'
} as const
const selectedClass = 'border-[#2563eb] bg-[#dbeafe] text-[#1e3a8a] font-bold shadow-md'
const idleClass = 'border-slate-300 bg-white text-slate-800 font-semibold hover:border-slate-500 hover:bg-slate-50'

export function OptionMark({ selected, compact = false }: { selected: boolean; compact?: boolean }) {
  const size = compact ? 'h-7 w-7' : 'h-8 w-8'
  if (!selected) {
    return <span aria-hidden="true" className={`shrink-0 ${size} rounded-full border-[3px] border-slate-400 bg-white`} />
  }
  return (
    <span aria-hidden="true" className={`shrink-0 ${size} rounded-full bg-[#2563eb] text-white flex items-center justify-center`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}

type OptionButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'aria-pressed'> & {
  selected: boolean
  size?: keyof typeof sizes
}

/** Toggle-style choice (`aria-pressed`) with the check mark, as in the screening. */
export function OptionButton({ selected, size = 'regular', className = '', children, ...props }: OptionButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-selected={selected}
      className={`${base} ${sizes[size]} ${selected ? selectedClass : idleClass} ${className}`}
      {...props}
    >
      <OptionMark selected={selected} compact={size === 'compact'} />
      <span>{children}</span>
    </button>
  )
}
