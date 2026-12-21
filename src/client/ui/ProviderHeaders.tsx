import type { ReactElement } from 'react'
import type { ProviderConfigState } from '../../types/provider'
import type { ClientTranslate } from '../locales'
import { useRef, useState } from 'react'
import { normalizeProviderHeaders, publicProviderHeaders } from '../../utils/provider-headers'
import { Button, IconChevronDownOutlineRegular, IconPlusOutlineRegular, Input, Tag } from '../components/official'

export interface HeaderRow {
  id: number
  name: string
  value: string
}

interface ProviderHeadersProps {
  headers: ProviderConfigState['headers']
  draft: HeaderRow[] | null
  onChange: (rows: HeaderRow[] | null) => void
  onSave: (headers: Record<string, string>) => void
  disabled: boolean
  t: ClientTranslate
}

export function ProviderHeaders({ headers, draft, onChange, onSave, disabled, t }: ProviderHeadersProps): ReactElement {
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState('')
  const nextId = useRef(-1)
  const saved = Object.entries(publicProviderHeaders(headers)).map(([name, value], id) => ({ id, name, value }))
  const rows = draft ?? (saved.length ? saved : [{ id: 0, name: '', value: '' }])
  const empty = !saved.length && draft === null

  function change(next: HeaderRow[]): void {
    setError('')
    const unchanged = next.length === saved.length && next.every(({ name, value }, index) => name === saved[index]?.name && value === saved[index]?.value)
    const blank = !saved.length && next.length === 1 && !next[0]?.name && !next[0]?.value
    onChange(unchanged || blank ? null : next)
  }

  function save(): void {
    const entries = rows.map(({ name, value }) => [name.trim(), value] as const)
    if (entries.some(([name, value]) => !name || !value.trim())) {
      setError(t('provider.headersIncomplete'))
      return
    }
    if (new Set(entries.map(([name]) => name.toLowerCase())).size !== entries.length) {
      setError(t('provider.headersDuplicate'))
      return
    }
    try {
      onSave(normalizeProviderHeaders(Object.fromEntries(entries)))
    }
    catch {
      setError(t('provider.headersInvalid'))
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <button
        type="button"
        aria-label={t('provider.headers')}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left text-[14px] font-normal leading-[22px] text-[var(--dsw-alias-label-primary)]"
        onClick={() => setExpanded(!expanded)}
      >
        {t('provider.headers')}
        {saved.length > 0 && <Tag tone="neutral">{saved.length}</Tag>}
        {draft !== null && <Tag tone="neutral">{t('provider.headersUnsaved')}</Tag>}
        <IconChevronDownOutlineRegular size={14} className={`ml-auto ${expanded ? 'rotate-180' : ''}`} />
      </button>
      {expanded && (
        <>
          <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.headersHint')}</p>
          {rows.map((row, index) => (
            <div key={row.id} className="flex min-w-0 items-center gap-2">
              <Input
                aria-label={t('provider.headerName', { index: index + 1 })}
                placeholder="X-Project"
                className="min-w-0 flex-1"
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                value={row.name}
                onChange={event => change(rows.with(index, { ...row, name: event.target.value }))}
              />
              <Input
                aria-label={t('provider.headerValue', { index: index + 1 })}
                placeholder="example"
                className="min-w-0 flex-1"
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                value={row.value}
                onChange={event => change(rows.with(index, { ...row, value: event.target.value }))}
              />
              <Button variant="ghost" size="sm" aria-label={t('provider.headerDelete', { index: index + 1 })} disabled={disabled || empty} onClick={() => change(rows.filter(item => item !== row))}>
                {t('action.delete')}
              </Button>
            </div>
          ))}
          {error && <p role="alert" className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" icon={<IconPlusOutlineRegular />} disabled={disabled || rows.length >= 32} onClick={() => change([...rows, { id: nextId.current--, name: '', value: '' }])}>
              {t('provider.headerAdd')}
            </Button>
            <div className="ml-auto flex items-center gap-2">
              {draft !== null && <Button size="sm" variant="ghost" disabled={disabled} onClick={() => change(saved)}>{t('action.cancel')}</Button>}
              <Button size="sm" variant="ghost" disabled={disabled || empty || !rows.length} onClick={() => change([])}>{t('provider.headersClear')}</Button>
              <Button size="sm" variant="outline" disabled={disabled || draft === null} onClick={save}>{t('provider.headersSave')}</Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
