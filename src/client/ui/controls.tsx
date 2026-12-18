import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactElement, ReactNode, SelectHTMLAttributes } from 'react'

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}

const buttonBase = 'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-brand-primary)] disabled:cursor-not-allowed disabled:opacity-50'

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger'

export function Button({ variant = 'outline', className, type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }): ReactElement {
  const variantClass = variant === 'primary'
    ? 'border-transparent bg-[var(--dsw-alias-brand-primary)] text-[var(--dsw-alias-label-on-color)] hover:opacity-90'
    : variant === 'danger'
      ? 'border-transparent bg-transparent text-[var(--dsw-alias-state-error-primary)] hover:bg-[var(--dsw-alias-interactive-bg-hover)]'
      : variant === 'ghost'
        ? 'border-transparent bg-transparent text-[var(--dsw-alias-label-secondary)] hover:bg-[var(--dsw-alias-interactive-bg-hover)] hover:text-[var(--dsw-alias-label-primary)]'
        : 'border-[var(--dsw-alias-border-l2)] bg-[var(--dsw-alias-bg-layer-1)] text-[var(--dsw-alias-label-primary)] hover:bg-[var(--dsw-alias-interactive-bg-hover)]'
  return <button type={type} className={cx(buttonBase, variantClass, className)} {...props} />
}

export function IconButton({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }): ReactElement {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--dsw-alias-label-secondary)] transition-colors hover:bg-[var(--dsw-alias-interactive-bg-hover)] hover:text-[var(--dsw-alias-label-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-brand-primary)] disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function Switch({ checked, onChange, disabled, label }: { checked: boolean, onChange: (checked: boolean) => void, disabled?: boolean, label?: string }): ReactElement {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation()
        onChange(!checked)
      }}
      className={cx(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-brand-primary)] disabled:cursor-not-allowed disabled:opacity-45',
        checked
          ? 'bg-[var(--dsw-alias-brand-primary)]'
          : 'bg-[var(--dsw-alias-border-l2)]',
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          'pointer-events-none block h-4 w-4 rounded-full bg-[var(--dsw-alias-label-on-color)] shadow-sm transition-transform',
          checked ? 'translate-x-[18px]' : 'translate-x-[2px]',
        )}
      />
    </button>
  )
}

const inputBase = 'h-9 w-full rounded-[10px] border border-[var(--dsw-alias-border-l2)] bg-[var(--dsw-alias-bg-layer-1)] px-3 text-[13px] text-[var(--dsw-alias-label-primary)] outline-none transition-colors placeholder:text-[var(--dsw-alias-label-tertiary)] focus:border-[var(--dsw-alias-brand-primary)] disabled:cursor-not-allowed disabled:opacity-50'

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>): ReactElement {
  return <input className={cx(inputBase, className)} {...props} />
}

export function SelectInput({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>): ReactElement {
  return (
    <select className={cx(inputBase, 'pr-8', className)} {...props}>
      {children}
    </select>
  )
}

export function Spinner({ className }: { className?: string }): ReactElement {
  return (
    <svg className={cx('h-4 w-4 animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.2" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export function CountBadge({ count }: { count: number }): ReactElement {
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--dsw-alias-bg-layer-3)] px-1.5 text-[11px] font-medium text-[var(--dsw-alias-label-secondary)]">
      {count}
    </span>
  )
}

export function Alert({ children, tone = 'error' }: { children: ReactNode, tone?: 'error' | 'success' | 'info' }): ReactElement {
  const toneClass = tone === 'error'
    ? 'border-[var(--dsw-alias-state-error-primary)] text-[var(--dsw-alias-state-error-primary)]'
    : tone === 'success'
      ? 'border-[var(--dsw-alias-state-success-primary)] text-[var(--dsw-alias-state-success-primary)]'
      : 'border-[var(--dsw-alias-border-l2)] text-[var(--dsw-alias-label-secondary)]'
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('rounded-xl border px-3 py-2 text-[12px] leading-[18px]', toneClass)}>
      {children}
    </div>
  )
}

export function BackIcon(): ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function SearchIcon(): ReactElement {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

export function PlusIcon(): ReactElement {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export function ChevronDownIcon(): ReactElement {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ExternalIcon(): ReactElement {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6.5 3H3.8A.8.8 0 0 0 3 3.8v8.4c0 .44.36.8.8.8h8.4c.44 0 .8-.36.8-.8V9.5M9 3h4v4M7 9l6-6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CheckIcon(): ReactElement {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
