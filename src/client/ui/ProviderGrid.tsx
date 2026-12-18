import type { ReactElement } from 'react'
import type { CatalogProvider, ProviderState } from '../../types/provider'
import type { CatalogPayload, ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import { isProviderEnabled } from '../data'
import { CountBadge, cx, Switch } from './controls'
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
      className="group flex min-h-[150px] cursor-pointer flex-col rounded-2xl border border-[var(--dsw-alias-border-l2)] bg-[var(--dsw-alias-bg-layer-1)] p-4 text-left shadow-[inset_0_0_0_0.5px_var(--dsw-alias-border-l2)] transition-colors hover:border-[var(--dsw-alias-border-l3)] hover:bg-[var(--dsw-alias-interactive-bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-brand-primary)]"
    >
      <div className="flex items-center gap-2">
        <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden', !provider.enabled && 'opacity-70')}>
          <ProviderLogo id={provider.id} size={28} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold leading-5 text-[var(--dsw-alias-label-primary)]" title={provider.name}>{provider.name}</span>
        {codingPlan && (
          <span className="shrink-0 rounded-md bg-[color-mix(in_srgb,var(--dsw-alias-brand-primary)_14%,transparent)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--dsw-alias-brand-text)]">
            Coding Plan
          </span>
        )}
      </div>
      <p className="mt-2 line-clamp-2 min-h-10 text-[12px] leading-[19px] text-[var(--dsw-alias-label-secondary)]">
        {provider.description || t('provider.noDescription')}
      </p>
      <div className="mt-auto flex items-center justify-end border-t border-[var(--dsw-alias-border-l4)] pt-3">
        <Switch
          checked={provider.enabled}
          onChange={checked => onToggle(provider.id, checked)}
          disabled={busy}
          label={provider.name}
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

  const enabled = providers.filter(provider => provider.enabled)
  const disabledCustom = providers.filter(provider => !provider.enabled && !provider.builtin)
  const disabledBuiltin = providers.filter(provider => !provider.enabled && provider.builtin)
  const section = (title: string, list: GridProvider[]): ReactElement => (
    <section className="grid gap-4">
      <h3 className="flex items-center gap-2 text-[16px] font-semibold leading-6 text-[var(--dsw-alias-label-primary)]">
        {title}
        <CountBadge count={list.length} />
      </h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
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
    <div className="grid gap-6">
      {enabled.length > 0 && section(t('provider.sectionEnabled'), enabled)}
      {disabledCustom.length > 0 && section(t('provider.sectionCustom'), disabledCustom)}
      {disabledBuiltin.length > 0 && section(t('provider.sectionDisabled'), disabledBuiltin)}
    </div>
  )
}
