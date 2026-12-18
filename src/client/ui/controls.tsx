import type { ReactElement, ReactNode, SelectHTMLAttributes } from 'react'

export function Alert({ children, tone = 'error' }: { children: ReactNode, tone?: 'error' | 'success' | 'info' }): ReactElement {
  const toneClass = tone === 'error'
    ? 'border-[var(--dsw-alias-state-error-primary)] text-[var(--dsw-alias-state-error-primary)]'
    : tone === 'success'
      ? 'border-[var(--dsw-alias-state-success-primary)] text-[var(--dsw-alias-state-success-primary)]'
      : 'border-[var(--dsw-alias-border-l2)] text-[var(--dsw-alias-label-secondary)]'
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-[10px] border-[0.5px] px-3 py-2 text-[12px] leading-[18px] ${toneClass}`}>
      {children}
    </div>
  )
}

export function SelectInput({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>): ReactElement {
  return (
    <select
      className={`rounded-md border-[0.5px] border-[var(--dsw-alias-border-l1)] bg-transparent px-2.5 py-1.5 text-[13px] text-[var(--dsw-alias-label-primary)] outline-none disabled:cursor-not-allowed disabled:opacity-50 ${className ?? ''}`}
      {...props}
    >
      {children}
    </select>
  )
}
