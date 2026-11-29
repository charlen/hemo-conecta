import { ButtonHTMLAttributes, forwardRef } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary'
}

/*
 * Colors use explicit arbitrary values: the `primary` color from tailwind.config.js
 * is not loaded by Tailwind 4 (no @config), so `bg-primary` would not be generated.
 * Disabled buttons get a neutral, flat look and a not-allowed cursor (Titan #933).
 */
const base =
  'appearance-none px-8 py-4 text-xl font-semibold rounded-2xl transition-all min-h-[56px] shadow-sm focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:shadow-none disabled:active:scale-100'

const variants = {
  primary:
    'bg-[#2563eb] text-white border-0 hover:bg-[#1d4ed8] active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500 disabled:hover:bg-slate-200',
  secondary:
    'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:hover:bg-slate-100'
} as const

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'secondary', className = '', ...props }, ref) {
  return <button ref={ref} className={`${base} ${variants[variant]} ${className}`} {...props} />
})

/** Text-style button for secondary actions ("Recomeçar"), same focus ring as the rest. */
export const LinkButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function LinkButton(
  { className = '', type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center min-h-[44px] px-1 text-lg font-semibold text-[#1d4ed8] underline underline-offset-4 hover:text-[#1e3a8a] rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-2 ${className}`}
      {...props}
    />
  )
})
