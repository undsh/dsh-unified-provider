import type { ReactElement, ReactNode } from 'react'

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
