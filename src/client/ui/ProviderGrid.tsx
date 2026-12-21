import type { ReactElement } from 'react'
import type { CatalogProvider, ExternalProvider, ProviderState } from '../../types/provider'
import type { CatalogPayload, ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import type { NearTokenSummary } from '../neartoken'
import { useState } from 'react'
import { isModelTypeVisible, SHOW_MEDIA_MODEL_TYPES, SHOW_MEDIA_ONLY_PROVIDERS } from '../../config/constants'
import { nearTokenProvider } from '../../lib/neartoken'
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
  statusTag?: { label: string, tone: 'success' | 'neutral' }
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
      className="group flex cursor-pointer flex-col gap-1.5 rounded-[var(--dsw-radius-xl)] border-[0.5px] border-[var(--dsw-alias-settings-card-stroke)] bg-[var(--dsw-alias-settings-card-fill)] px-3 py-3 text-left transition-colors hover:bg-[var(--dsw-alias-interactive-bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-brand-primary)]"
    >
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center ${!provider.enabled ? 'opacity-70' : ''}`}>
          <ProviderLogo id={provider.id} size={28} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[14px] font-medium leading-[22px] text-[var(--dsw-alias-label-primary)]" title={provider.name}>{provider.name}</span>
        {codingPlan && <Tag tone="info">Coding Plan</Tag>}
        {provider.statusTag !== undefined && <Tag tone={provider.statusTag.tone}>{provider.statusTag.label}</Tag>}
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

function nearTokenGridProvider(provider: ExternalProvider, t: ClientTranslate, data: ClientStatePayload, nearToken: NearTokenSummary | undefined): GridProvider {
  return {
    id: provider.id,
    name: provider.name,
    description: t('provider.description.neartoken'),
    builtin: true,
    enabled: isProviderEnabled(provider, data.state),
    state: data.state.providers[provider.id],
    settings: provider.settings,
    ...(nearToken === undefined
      ? {}
      : {
          statusTag: nearToken.installed
            ? nearToken.configured
              ? { label: t('provider.neartoken.signedIn'), tone: 'success' as const }
              : { label: t('provider.neartoken.signedOut'), tone: 'neutral' as const }
            : { label: t('provider.neartoken.missing'), tone: 'neutral' as const },
        }),
  }
}

export interface ProviderGridProps {
  catalog: CatalogPayload
  data: ClientStatePayload
  t: ClientTranslate
  busyProviderId: string | null
  nearToken?: NearTokenSummary
  onSelect: (id: string) => void
  onToggle: (id: string, enabled: boolean) => void
}

export function ProviderGrid({ catalog, data, t, busyProviderId, nearToken, onSelect, onToggle }: ProviderGridProps): ReactElement {
  const providers: GridProvider[] = []
  for (const provider of catalog.snapshot.providers) {
    if (!SHOW_MEDIA_ONLY_PROVIDERS && !SHOW_MEDIA_MODEL_TYPES) {
      const hasCatalogType = catalog.snapshot.models.some(model => model.providerId === provider.id && isModelTypeVisible(String(model.type)))
      const hasCustomType = Object.values(data.state.providers[provider.id]?.customModels ?? {}).some(model => isModelTypeVisible(String(model.type)))
      if (!hasCatalogType && !hasCustomType)
        continue
    }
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
    ids.add(id)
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
  const externalProvider = nearTokenProvider()
  if (!ids.has(externalProvider.id))
    providers.unshift(nearTokenGridProvider(externalProvider, t, data, nearToken))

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
      <div className="grid grid-cols-[repeat(auto-fill,minmax(max(220px,30%),1fr))] gap-3">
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
