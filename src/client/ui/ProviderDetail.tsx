import type { ReactElement } from 'react'
import type { CatalogModel, CatalogProvider, ProviderState } from '../../types/provider'
import type { CatalogPayload, ClientStatePayload, CredentialView } from '../api'
import type { ClientTranslate } from '../locales'
import type { NearTokenSummary } from '../neartoken'
import type { NearTokenInstallOutcome } from '../neartoken-install'
import { useEffect, useState } from 'react'
import { isModelTypeVisible } from '../../config/constants'
import { isNearTokenProvider, nearTokenProvider } from '../../lib/neartoken'
import { setProviderEnabledRequest } from '../api'
import { Button, IconChevronLeftOutlineRegular, IconLinkOutlineRegular, IconSettingsOutlineRegular, Switch, Tag } from '../components/official'
import { providerModels } from '../data'
import { EditCustomProviderModal } from './EditCustomProviderModal'
import { ModelList } from './ModelList'
import { NearTokenPanel } from './NearTokenPanel'
import { OAuthPanel } from './OAuthPanel'
import { ProviderLogo } from './provider-icons'
import { ProviderConfigForm } from './ProviderConfigForm'
import { useToast } from './toast'

export interface ProviderDetailProps {
  providerId: string
  catalog: CatalogPayload
  data: ClientStatePayload
  t: ClientTranslate
  onBack: () => void
  onUpdated: (payload: ClientStatePayload) => void
  onNearTokenSummaryChange?: (summary: NearTokenSummary) => void
  installNearToken?: () => Promise<NearTokenInstallOutcome>
  setNearTokenEnabled?: (enabled: boolean) => Promise<NearTokenInstallOutcome>
}

function customCatalogProvider(id: string, state: ProviderState | undefined): CatalogProvider | undefined {
  if (state?.customProvider === undefined)
    return undefined
  return {
    id,
    name: state.customProvider.name,
    description: state.customProvider.description ?? '',
    enabled: true,
    settings: {
      sdkType: state.customProvider.sdkType,
      supportResponsesApi: state.customProvider.sdkType === 'openai' || state.customProvider.sdkType === 'router',
      showModelFetcher: true,
      proxyUrl: {},
    },
  }
}

export function ProviderDetail({ providerId, catalog, data, t, onBack, onUpdated, onNearTokenSummaryChange, installNearToken, setNearTokenEnabled }: ProviderDetailProps): ReactElement {
  const builtin = catalog.snapshot.providers.find(provider => provider.id === providerId)
  const providerState = data.state.providers[providerId]
  const external = builtin === undefined && providerState?.customProvider === undefined && isNearTokenProvider(providerId) ? nearTokenProvider() : undefined
  const custom = builtin === undefined && external === undefined ? customCatalogProvider(providerId, providerState) : undefined
  const provider = builtin ?? external ?? custom
  const showToast = useToast()
  const [busy, setBusy] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  useEffect(() => {
    if (provider === undefined)
      showToast(t('error.load', { message: providerId }), 'error')
  }, [providerId, provider === undefined, showToast, t])

  if (provider === undefined) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <Button variant="ghost" size="sm" icon={<IconChevronLeftOutlineRegular />} onClick={onBack}>{t('settings.back')}</Button>
        </div>
      </div>
    )
  }

  const enabled = providerState?.enabled ?? ((builtin !== undefined || external !== undefined) && provider.enabled === true)
  const credentials: CredentialView = data.credentials[providerId] ?? { configured: false, writable: false }
  const models: CatalogModel[] = providerModels(providerId, catalog.snapshot.models, data.state).filter(model => isModelTypeVisible(String(model.type)))
  const catalogModelIds = new Set(catalog.snapshot.models.filter(model => model.providerId === providerId).map(model => model.id))
  const description = t(`provider.description.${providerId}` as Parameters<ClientTranslate>[0]) || String(provider.description ?? '')
  const codingPlan = providerId.toLowerCase().endsWith('codingplan')
  const providerURL = typeof provider.url === 'string' ? provider.url : undefined
  const canFetchModels = custom !== undefined || provider.settings?.showModelFetcher === true
  const isNearToken = external !== undefined
  const isOAuth = !isNearToken && provider.settings?.authType === 'oauthDeviceFlow'

  async function toggle(enabledNext: boolean): Promise<void> {
    setBusy(true)
    try {
      if (providerId === 'neartoken' && setNearTokenEnabled !== undefined) {
        const outcome = await setNearTokenEnabled(enabledNext)
        if (outcome.kind === 'failed') {
          showToast(outcome.message, 'error')
          return
        }
      }
      onUpdated(await setProviderEnabledRequest(providerId, enabledNext))
    }
    catch (cause) {
      showToast(cause instanceof Error ? cause.message : String(cause), 'error')
    }
    finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center">
        <Button variant="ghost" size="sm" icon={<IconChevronLeftOutlineRegular />} onClick={onBack}>{t('settings.back')}</Button>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-wrap items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--dsw-radius-md)] bg-[var(--dsw-alias-settings-card-fill)]">
            <ProviderLogo id={providerId} size={32} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 text-[16px] font-medium leading-6 text-[var(--dsw-alias-label-primary)]">{provider.name}</h2>
              {codingPlan && <Tag tone="info">Coding Plan</Tag>}
              {custom !== undefined && (
                <Button variant="ghost" size="sm" icon={<IconSettingsOutlineRegular />} aria-label={t('provider.editTitle')} title={t('provider.editTitle')} onClick={() => setEditOpen(true)} />
              )}
              {providerURL !== undefined && providerURL.length > 0 && (
                <a href={providerURL} target="_blank" rel="noreferrer" aria-label={provider.name} className="inline-flex text-[var(--dsw-alias-label-tertiary)] hover:text-[var(--dsw-alias-label-primary)]">
                  <IconLinkOutlineRegular size={16} />
                </a>
              )}
            </div>
            <p className="mb-0 mt-1 max-w-3xl text-[13px] leading-[20px] text-[var(--dsw-alias-label-tertiary)]">{description}</p>
          </div>
          <Switch checked={enabled} onChange={checked => void toggle(checked)} disabled={busy} label={`${t('provider.enabledToggle')} ${provider.name}`} />
        </header>

        {isNearToken
          ? <NearTokenPanel t={t} onSummaryChange={onNearTokenSummaryChange} installPlugin={installNearToken} />
          : isOAuth
            ? <OAuthPanel providerId={providerId} t={t} onUpdated={onUpdated} />
            : <ProviderConfigForm provider={provider} providerState={providerState} checkModels={models} credentials={credentials} t={t} onUpdated={onUpdated} />}
        {!isNearToken && (
          <div>
            <ModelList
              key={providerId}
              providerId={providerId}
              providerState={providerState}
              models={models}
              catalogModelIds={catalogModelIds}
              canFetchModels={canFetchModels}
              t={t}
              onUpdated={onUpdated}
            />
          </div>
        )}
      </div>
      {editOpen && providerState?.customProvider !== undefined && (
        <EditCustomProviderModal
          providerId={providerId}
          initial={providerState.customProvider}
          t={t}
          onCancel={() => setEditOpen(false)}
          onUpdated={(next) => {
            onUpdated(next)
            setEditOpen(false)
          }}
          onDeleted={(next) => {
            onUpdated(next)
            setEditOpen(false)
            onBack()
          }}
        />
      )}
    </div>
  )
}
