import type { ReactElement } from 'react'
import type { CatalogProvider, ProviderState } from '../../types/provider'
import type { CatalogPayload, ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import { useState } from 'react'
import { IconSearchOutlineRegular, Input, Switch, Tag } from '../components/official'
import { isProviderEnabled } from '../data'
import { ProviderLogo } from './provider-icons'

interface GridProvider {
  id: string
  name: string
  description: string
  builtin: boolean
  enabled: boolean
  state: ProviderState | undefined
  settings: CatalogProvider['settings']
}

function ProviderCard({ provider, t, busy, onSelect, onToggle }: {
  provider: GridProvider
  t: ClientTranslate
  busy: boolean
  onSelect: (id: string) => void
  onToggle: (id: string, enabled: boolean) => void
}): ReactElement {
  const codingPlan = provider.id.toLowerCase().endsWith('codingplan')
  const activate = (): void => onSelect(provider.id)
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={provider.name}
      onClick={activate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          activate()
        }
      }}
      className="group flex cursor-pointer flex-col gap-1.5 rounded-[var(--dsw-radius-xl)] border-[0.5px] border-[var(--dsw-alias-settings-card-stroke)] bg-[var(--dsw-alias-settings-card-fill)] px-3 py-1.5 text-left transition-colors hover:bg-[var(--dsw-alias-interactive-bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-brand-primary)]"
    >
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center ${!provider.enabled ? 'opacity-70' : ''}`}>
          <ProviderLogo id={provider.id} size={28} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium leading-[22px] text-[var(--dsw-alias-label-primary)]" title={provider.name}>{provider.name}</span>
        {codingPlan && <Tag tone="info">Coding Plan</Tag>}
      </div>
      <p className="line-clamp-2 min-h-9 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
        {provider.description || t('provider.noDescription')}
      </p>
      <div
        className="mt-auto flex items-center justify-end border-t-[0.5px] border-[var(--dsw-alias-border-l2)] pt-1.5"
        onClick={event => event.stopPropagation()}
        onKeyDown={event => event.stopPropagation()}
      >
        <Switch
          checked={provider.enabled}
          onChange={checked => onToggle(provider.id, checked)}
          disabled={busy}
          label={`${t('provider.enabledToggle')} ${provider.name}`}
        />
      </div>
    </article>
  )
}

export interface ProviderGridProps {
  catalog: CatalogPayload
  data: ClientStatePayload
  t: ClientTranslate
  busyProviderId: string | null
  onSelect: (id: string) => void
  onToggle: (id: string, enabled: boolean) => void
}

export function ProviderGrid({ catalog, data, t, busyProviderId, onSelect, onToggle }: ProviderGridProps): ReactElement {
  const providers: GridProvider[] = []
  for (const provider of catalog.snapshot.providers) {
    providers.push({
      id: provider.id,
      name: provider.name,
      description: t(`provider.description.${provider.id}` as Parameters<ClientTranslate>[0]) || String(provider.description ?? ''),
      builtin: true,
      enabled: isProviderEnabled(provider, data.state),
      state: data.state.providers[provider.id],
      settings: provider.settings,
    })
  }
  const ids = new Set(providers.map(provider => provider.id))
  for (const [id, state] of Object.entries(data.state.providers)) {
    if (ids.has(id) || state.customProvider === undefined)
      continue
    providers.push({
      id,
      name: state.customProvider.name,
      description: state.customProvider.description ?? t('provider.noDescription'),
      builtin: false,
      enabled: state.enabled === true,
      state,
      settings: undefined,
    })
  }

  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const visibleProviders = normalizedQuery.length === 0
    ? providers
    : providers.filter(provider => `${provider.name} ${provider.id} ${provider.description}`.toLowerCase().includes(normalizedQuery))
  const enabled = visibleProviders.filter(provider => provider.enabled)
  const disabledCustom = visibleProviders.filter(provider => !provider.enabled && !provider.builtin)
  const disabledBuiltin = visibleProviders.filter(provider => !provider.enabled && provider.builtin)
  const section = (title: string, list: GridProvider[]): ReactElement => (
    <section className="flex min-w-0 flex-col gap-2.5">
      <h3 className="m-0 flex items-center gap-2 text-[13px] font-medium leading-[22px] text-[var(--dsw-alias-label-primary)]">
        {title}
        <Tag tone="neutral">{list.length}</Tag>
      </h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-3 gap-y-6">
        {list.map(provider => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            t={t}
            busy={busyProviderId === provider.id}
            onSelect={onSelect}
            onToggle={onToggle}
          />
        ))}
      </div>
    </section>
  )

  return (
    <div className="flex min-w-0 flex-col gap-7">
      <Input
        value={query}
        onChange={event => setQuery(event.target.value)}
        icon={<IconSearchOutlineRegular />}
        placeholder={t('provider.searchProviders')}
        aria-label={t('provider.searchProviders')}
        className="w-full max-w-[360px]"
      />
      {enabled.length > 0 && section(t('provider.sectionEnabled'), enabled)}
      {disabledCustom.length > 0 && section(t('provider.sectionCustom'), disabledCustom)}
      {disabledBuiltin.length > 0 && section(t('provider.sectionDisabled'), disabledBuiltin)}
      {normalizedQuery.length > 0 && visibleProviders.length === 0 && (
        <p className="m-0 text-[13px] leading-[22px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.searchEmpty')}</p>
      )}
    </div>
  )
}
