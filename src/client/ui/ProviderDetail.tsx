import type { ReactElement } from 'react'
import type { CatalogModel, CatalogProvider, ProviderState } from '../../types/provider'
import type { CatalogPayload, ClientStatePayload, CredentialView } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useState } from 'react'
import { setProviderEnabledRequest } from '../api'
import { providerModels, providerNeedsKey } from '../data'
import { Alert, BackIcon, ExternalIcon, Switch } from './controls'
import { ModelList } from './ModelList'
import { ProviderLogo } from './provider-icons'
import { ProviderConfigForm } from './ProviderConfigForm'

export interface ProviderDetailProps {
  providerId: string
  catalog: CatalogPayload
  data: ClientStatePayload
  t: ClientTranslate
  onBack: () => void
  onUpdated: (payload: ClientStatePayload) => void
}

function customCatalogProvider(id: string, state: ProviderState | undefined): CatalogProvider | undefined {
  if (state?.customProvider === undefined)
    return undefined
  return {
    id,
    name: state.customProvider.name,
    description: state.customProvider.description ?? '',
    enabled: true,
    settings: { sdkType: state.customProvider.sdkType },
  }
}

export function ProviderDetail({ providerId, catalog, data, t, onBack, onUpdated }: ProviderDetailProps): ReactElement {
  const builtin = catalog.snapshot.providers.find(provider => provider.id === providerId)
  const providerState = data.state.providers[providerId]
  const custom = builtin === undefined ? customCatalogProvider(providerId, providerState) : undefined
  const provider = builtin ?? custom
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setError(null)
  }, [providerId])

  if (provider === undefined) {
    return (
      <div className="grid gap-4">
        <button type="button" onClick={onBack} className="inline-flex w-fit items-center gap-1 text-[13px] text-[var(--dsw-alias-label-secondary)] hover:text-[var(--dsw-alias-label-primary)]">
          <BackIcon />
          {t('settings.back')}
        </button>
        <Alert>{t('error.load', { message: providerId })}</Alert>
      </div>
    )
  }

  const enabled = providerState?.enabled ?? (builtin !== undefined && provider.enabled === true)
  const credentials: CredentialView = data.credentials[providerId] ?? { configured: false, writable: false }
  const models: CatalogModel[] = providerModels(providerId, catalog.snapshot.models, data.state)
  const catalogModelIds = new Set(catalog.snapshot.models.filter(model => model.providerId === providerId).map(model => model.id))
  const description = t(`provider.description.${providerId}` as Parameters<ClientTranslate>[0]) || String(provider.description ?? '')
  const codingPlan = providerId.toLowerCase().endsWith('codingplan')
  const providerURL = typeof provider.url === 'string' ? provider.url : undefined

  async function toggle(enabledNext: boolean): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      onUpdated(await setProviderEnabledRequest(providerId, enabledNext))
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
    finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-1.5 text-[13px] text-[var(--dsw-alias-label-secondary)] transition-colors hover:bg-[var(--dsw-alias-interactive-bg-hover)] hover:text-[var(--dsw-alias-label-primary)]"
        >
          <BackIcon />
          {t('settings.back')}
        </button>
      </div>

      <div className="grid gap-5 rounded-2xl border border-[var(--dsw-alias-border-l2)] bg-[var(--dsw-alias-bg-layer-1)] p-5">
        <header className="flex flex-wrap items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--dsw-alias-bg-layer-2)]">
            <ProviderLogo id={providerId} size={36} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[18px] font-semibold leading-7 text-[var(--dsw-alias-label-primary)]">{provider.name}</h2>
              {codingPlan && (
                <span className="rounded-md bg-[color-mix(in_srgb,var(--dsw-alias-brand-primary)_14%,transparent)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--dsw-alias-brand-text)]">
                  Coding Plan
                </span>
              )}
              {providerURL !== undefined && providerURL.length > 0 && (
                <a href={providerURL} target="_blank" rel="noreferrer" aria-label={provider.name} className="inline-flex text-[var(--dsw-alias-label-tertiary)] hover:text-[var(--dsw-alias-label-primary)]">
                  <ExternalIcon />
                </a>
              )}
            </div>
            <p className="mt-1 max-w-3xl text-[12px] leading-[19px] text-[var(--dsw-alias-label-secondary)]">{description}</p>
          </div>
          <Switch checked={enabled} onChange={checked => void toggle(checked)} disabled={busy} label={t('provider.enabledToggle')} />
        </header>

        {error !== null && <Alert>{error}</Alert>}
        <ProviderConfigForm provider={provider} providerState={providerState} credentials={credentials} t={t} onUpdated={onUpdated} />
        {providerNeedsKey(provider) && (
          <p className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.chatHint')}</p>
        )}

        <div className="border-t border-[var(--dsw-alias-border-l4)] pt-4">
          <ModelList
            key={providerId}
            providerId={providerId}
            providerState={providerState}
            models={models}
            catalogModelIds={catalogModelIds}
            t={t}
            onUpdated={onUpdated}
          />
        </div>
      </div>
    </div>
  )
}
