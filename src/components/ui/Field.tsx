import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

type Common = { label?: ReactNode; error?: string; hint?: ReactNode; className?: string }
type InputProps = Common & { as?: 'input' } & Omit<InputHTMLAttributes<HTMLInputElement>, 'className'>
type AreaProps = Common & { as: 'textarea' } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'>
type SelectProps = Common & { as: 'select' } & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'>
export type FieldProps = InputProps | AreaProps | SelectProps

export default function Field({ label, error, hint, as: As = 'input', className, ...props }: FieldProps) {
  const id = useId()
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>}
      {/* @ts-expect-error props match the chosen element (see FieldProps) */}
      <As id={id} className={cn('field', error && 'border-chili-600')} aria-invalid={!!error} aria-describedby={error ? id + 'e' : undefined} {...props} />
      {hint && !error && <p className="mt-1 text-xs text-chai-500">{hint}</p>}
      {error && <p id={id + 'e'} role="alert" className="mt-1 text-xs font-semibold text-chili-600">{error}</p>}
    </div>
  )
}
