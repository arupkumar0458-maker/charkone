import type { ReactNode } from 'react'
import { motion, type HTMLMotionProps } from 'motion/react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

const base = 'inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50'
export type ButtonVariant = 'primary' | 'navy' | 'outline' | 'ghost' | 'danger' | 'success'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-saffron-400 text-ink-900 shadow-press hover:bg-saffron-300 active:translate-y-[2px] active:shadow-none',
  navy: 'bg-ink-900 text-white hover:bg-ink-700',
  outline: 'border-2 border-saffron-400 bg-white/60 text-ink-900 hover:bg-saffron-100',
  ghost: 'text-ink-900 hover:bg-saffron-100',
  danger: 'bg-chili-50 text-chili-600 hover:bg-chili-100',
  success: 'bg-leaf-600 text-white hover:bg-leaf-700',
}

/** Class string for links styled like buttons: <Link className={buttonClass('primary')}>. */
export const buttonClass = (variant: ButtonVariant = 'primary', className?: string): string => cn(base, variants[variant], className)

type Props = Omit<HTMLMotionProps<'button'>, 'children'> & { variant?: ButtonVariant; loading?: boolean; children?: ReactNode }

export default function Button({ variant = 'primary', loading = false, className, children, disabled, ...props }: Props) {
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      className={buttonClass(variant, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </motion.button>
  )
}
