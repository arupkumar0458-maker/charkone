import { Star } from 'lucide-react'
import { cn } from '@/utils/cn'

/** Read-only when onChange is missing; otherwise a radio-style picker. */
export default function Stars({ value, onChange, size = 'h-4 w-4' }: { value: number; onChange?: (n: number) => void; size?: string }) {
  if (!onChange) {
    return (
      <span className="inline-flex" role="img" aria-label={`${value} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cn(size, n <= value ? 'fill-saffron-400 text-saffron-400' : 'text-saffron-200')} />)}
      </span>
    )
  }
  return (
    <div role="radiogroup" aria-label="Rating" className="inline-flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="grid h-11 w-9 place-items-center">
          <Star className={cn(size === 'h-4 w-4' ? 'h-7 w-7' : size, 'transition-transform hover:scale-110', n <= value ? 'fill-saffron-400 text-saffron-400' : 'text-saffron-200')} />
        </button>
      ))}
    </div>
  )
}
