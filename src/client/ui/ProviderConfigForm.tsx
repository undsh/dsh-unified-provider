import type { ReactElement } from 'react'
import type { CatalogProvider, ProviderConfigState, ProviderState } from '../../types/provider'
import type { ClientStatePayload, CredentialView } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useState } from 'react'
import { setProviderApiKeyRequest, updateProviderConfigRequest } from '../api'
import { providerNeedsKey } from '../data'
import { Alert, Button, ExternalIcon, Switch, TextInput } from './controls'

export interface ProviderConfigFormProps {
  provider: CatalogProvider
  providerState: ProviderState | undefined
  credentials: CredentialView
  t: ClientTranslate
  onUpdated: (payload: ClientStatePayload) => void
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function configOf(providerState: ProviderState | undefined): ProviderConfigState {
  return providerState?.config ?? {}
}

export function ProviderConfigForm({ provider, providerState, credentials, t, onUpdated }: ProviderConfigFormProps): ReactElement {
  const [apiKey, setApiKey] = useState('')
  const [baseURL, setBaseURL] = useState('')
  const [busy, setBusy] = useState<'key' | 'config' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedField, setSavedField] = useState<string | null>(null)
  const config = configOf(providerState)
  const needsKey = providerNeedsKey(provider)
  const configuredBaseURL = typeof config.baseURL === 'string' ? config.baseURL : ''
  const settings = provider.settings ?? {}
  const showProxy = settings.proxyUrl !== undefined && settings.proxyUrl !== false
  const supportResponses = settings.supportResponsesApi === true
  const disableBrowser = settings.disableBrowserRequest === true
  const showFetchOnClient = !disableBrowser && (settings.defaultShowBrowserRequest === true || configuredBaseURL.length > 0 || credentials.configured)
  const enableResponseApi = config.enableResponseApi === true
  const fetchOnClient = config.fetchOnClient === true

  useEffect(() => {
    setBaseURL(configuredBaseURL)
  }, [provider.id, configuredBaseURL])

  useEffect(() => {
    setApiKey('')
    setError(null)
    setSavedField(null)
  }, [provider.id])

  const baseURLDirty = baseURL.trim() !== configuredBaseURL

  async function saveApiKey(): Promise<void> {
    const value = apiKey.trim()
    if (value.length === 0)
      return
    setBusy('key')
    setError(null)
    try {
      onUpdated(await setProviderApiKeyRequest(provider.id, value))
      setApiKey('')
    }
    catch (cause) {
      setError(messageOf(cause))
    }
    finally {
      setBusy(null)
    }
  }

  async function removeApiKey(): Promise<void> {
    setBusy('key')
    setError(null)
    try {
      onUpdated(await setProviderApiKeyRequest(provider.id, null))
    }
    catch (cause) {
      setError(messageOf(cause))
    }
    finally {
      setBusy(null)
    }
  }

  async function saveConfigPatch(patch: Record<string, unknown>, field: string): Promise<void> {
    setBusy('config')
    setError(null)
    setSavedField(null)
    try {
      onUpdated(await updateProviderConfigRequest(provider.id, patch))
      setSavedField(field)
    }
    catch (cause) {
      setError(messageOf(cause))
    }
    finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid gap-5">
      {error !== null && <Alert>{t('error.save', { message: error })}</Alert>}
      {savedField !== null && (
        <Alert tone="success">
          {t('action.save')}
          {' '}
          {savedField}
        </Alert>
      )}

      {needsKey
        ? (
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="up-api-key" className="text-[14px] font-medium leading-5 text-[var(--dsw-alias-label-primary)]">
                  {t('lobe.providerModels.config.apiKey.title')}
                </label>
                {credentials.configured && (
                  <span className="rounded-md bg-[var(--dsw-alias-state-success-tertiary)] px-1.5 py-0.5 text-[11px] text-[var(--dsw-alias-state-success-primary)]">
                    {t('provider.apiKeyConfigured')}
                  </span>
                )}
              </div>
              <p className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
                {t('provider.apiKeyHelp', { name: provider.name })}
              </p>
              <div className="flex gap-2">
                <TextInput
                  id="up-api-key"
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={event => setApiKey(event.target.value)}
                  disabled={busy !== null}
                  placeholder={credentials.configured ? t('provider.apiKeyNew') : t('provider.apiKeyPlaceholder', { name: provider.name })}
                />
                <Button variant="primary" disabled={busy !== null || apiKey.trim().length === 0} onClick={() => void saveApiKey()}>
                  {t('action.save')}
                </Button>
                {credentials.configured && (
                  <Button variant="ghost" disabled={busy !== null} onClick={() => void removeApiKey()}>
                    {t('provider.apiKeyRemove')}
                  </Button>
                )}
              </div>
              {typeof provider.apiKeyUrl === 'string' && provider.apiKeyUrl.length > 0 && (
                <a
                  href={provider.apiKeyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1 text-[12px] text-[var(--dsw-alias-brand-text)] hover:underline"
                >
                  {t('lobe.providerModels.config.helpDoc')}
                  <ExternalIcon />
                </a>
              )}
            </div>
          )
        : (
            <p className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.noKeyRequired')}</p>
          )}

      {showProxy && (
        <div className="grid gap-2">
          <label htmlFor="up-base-url" className="text-[14px] font-medium leading-5 text-[var(--dsw-alias-label-primary)]">
            {t('lobe.providerModels.config.baseURL.title')}
          </label>
          <p className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.baseURLDescription')}</p>
          <div className="flex gap-2">
            <TextInput
              id="up-base-url"
              value={baseURL}
              onChange={event => setBaseURL(event.target.value)}
              placeholder={t('lobe.providerModels.config.baseURL.placeholder')}
              disabled={busy !== null}
            />
            <Button
              variant="outline"
              disabled={busy !== null || !baseURLDirty}
              onClick={() => void saveConfigPatch({ baseURL: baseURL.trim().length === 0 ? null : baseURL.trim() }, t('lobe.providerModels.config.baseURL.title'))}
            >
              {t('action.save')}
            </Button>
          </div>
        </div>
      )}

      {supportResponses && (
        <div className="flex items-center justify-between gap-4">
          <div className="grid gap-1">
            <span className="text-[14px] font-medium leading-5 text-[var(--dsw-alias-label-primary)]">
              {t('lobe.providerModels.config.responsesApi.title')}
            </span>
            <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
              {t('lobe.providerModels.config.responsesApi.desc')}
            </span>
          </div>
          <Switch
            checked={enableResponseApi}
            onChange={checked => void saveConfigPatch({ enableResponseApi: checked }, t('lobe.providerModels.config.responsesApi.title'))}
            disabled={busy !== null}
            label={t('lobe.providerModels.config.responsesApi.title')}
          />
        </div>
      )}

      {showFetchOnClient && (
        <div className="flex items-center justify-between gap-4">
          <div className="grid gap-1">
            <span className="text-[14px] font-medium leading-5 text-[var(--dsw-alias-label-primary)]">
              {t('lobe.providerModels.config.fetchOnClient.title')}
            </span>
            <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
              {t('lobe.providerModels.config.fetchOnClient.desc')}
            </span>
          </div>
          <Switch
            checked={fetchOnClient}
            onChange={checked => void saveConfigPatch({ fetchOnClient: checked }, t('lobe.providerModels.config.fetchOnClient.title'))}
            disabled={busy !== null}
            label={t('lobe.providerModels.config.fetchOnClient.title')}
          />
        </div>
      )}

      <p className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.secretNote')}</p>
    </div>
  )
}
