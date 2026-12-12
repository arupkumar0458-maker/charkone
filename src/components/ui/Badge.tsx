import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

export type Tone = 'yellow' | 'green' | 'red' | 'blue' | 'navy' | 'gray'

const tones: Record<Tone, string> = {
  yellow: 'bg-saffron-100 text-saffron-600',
  green: 'bg-leaf-50 text-leaf-600',
  red: 'bg-chili-50 text-chili-600',
  blue: 'bg-sky-50 text-sky-600',
  navy: 'bg-ink-900 text-saffron-400',
  gray: 'bg-ink-300/30 text-ink-800',
}

interface Props { tone?: Tone; className?: string; children: ReactNode }

export default function Badge({ tone = 'yellow', className, children }: Props) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold', tones[tone], className)}>{children}</span>
}
