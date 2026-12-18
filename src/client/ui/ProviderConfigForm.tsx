import type { ReactElement } from 'react'
import type { CatalogModel, CatalogProvider, ProviderConfigState, ProviderState } from '../../types/provider'
import type { ClientStatePayload, CredentialView } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useState } from 'react'
import { checkProviderRequest, setProviderApiKeyRequest, updateProviderConfigRequest } from '../api'
import { Button, IconLinkOutlineRegular, Input, Switch, Tag } from '../components/official'
import { providerNeedsKey } from '../data'
import { Alert } from './controls'
import { SelectMenu } from './SelectMenu'

export interface ProviderConfigFormProps {
  provider: CatalogProvider
  providerState: ProviderState | undefined
  checkModels: CatalogModel[]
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

function FieldLabel({ htmlFor, children }: { htmlFor?: string, children: ReactElement | string }): ReactElement {
  return (
    <label htmlFor={htmlFor} className="inline-flex items-center gap-2 text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
      {children}
    </label>
  )
}

export function ProviderConfigForm({ provider, providerState, checkModels, credentials, t, onUpdated }: ProviderConfigFormProps): ReactElement {
  const [apiKey, setApiKey] = useState('')
  const [baseURL, setBaseURL] = useState('')
  const [busy, setBusy] = useState<'key' | 'config' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedField, setSavedField] = useState<string | null>(null)
  const [checkStatus, setCheckStatus] = useState<'idle' | 'checking' | 'passed' | 'failed'>('idle')
  const [checkError, setCheckError] = useState('')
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
  const chatModels = checkModels.filter(model => model.type === 'chat')
  const selectedCheckModel = (typeof config.checkModel === 'string' && config.checkModel.length > 0)
    ? config.checkModel
    : provider.checkModel ?? chatModels.find(model => model.enabled === true)?.id ?? chatModels[0]?.id ?? ''
  const checkOptions = [...chatModels]
  if (selectedCheckModel.length > 0 && !checkOptions.some(model => model.id === selectedCheckModel)) {
    const fallback = checkModels.find(model => model.id === selectedCheckModel)
    if (fallback !== undefined)
      checkOptions.unshift(fallback)
  }

  useEffect(() => {
    setBaseURL(configuredBaseURL)
  }, [provider.id, configuredBaseURL])

  useEffect(() => {
    setApiKey('')
    setError(null)
    setSavedField(null)
    setCheckStatus('idle')
    setCheckError('')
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

  async function runCheck(): Promise<void> {
    setCheckStatus('checking')
    setCheckError('')
    try {
      const result = await checkProviderRequest(provider.id)
      if (result.ok) {
        setCheckStatus('passed')
      }
      else {
        setCheckStatus('failed')
        setCheckError(result.error ?? '')
      }
    }
    catch (cause) {
      setCheckStatus('failed')
      setCheckError(messageOf(cause))
    }
  }

  async function saveConfigPatch(patch: Record<string, unknown>, field: string | null): Promise<void> {
    setBusy('config')
    setError(null)
    setSavedField(null)
    try {
      onUpdated(await updateProviderConfigRequest(provider.id, patch))
      if (field !== null)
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
    <div className="flex flex-col gap-3.5">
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
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="up-api-key">{t('lobe.providerModels.config.apiKey.title')}</FieldLabel>
                {credentials.configured && <Tag tone="success">{t('provider.apiKeyConfigured')}</Tag>}
              </div>
              <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
                {t('provider.apiKeyHelp', { name: provider.name })}
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  id="up-api-key"
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={event => setApiKey(event.target.value)}
                  disabled={busy !== null}
                  placeholder={credentials.configured ? t('provider.apiKeyNew') : t('provider.apiKeyPlaceholder', { name: provider.name })}
                  className="min-w-0 flex-1"
                />
                <Button variant="primary" disabled={busy !== null || apiKey.trim().length === 0} onClick={() => void saveApiKey()}>
                  {t('action.save')}
                </Button>
                {credentials.configured && (
                  <Button variant="ghost" className="text-[var(--dsw-alias-state-error-primary)]" disabled={busy !== null} onClick={() => void removeApiKey()}>
                    {t('provider.apiKeyRemove')}
                  </Button>
                )}
              </div>
              {typeof provider.apiKeyUrl === 'string' && provider.apiKeyUrl.length > 0 && (
                <a
                  href={provider.apiKeyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1 text-[12px] leading-[18px] text-[var(--dsw-alias-brand-text)] hover:underline"
                >
                  {t('lobe.providerModels.config.helpDoc')}
                  <IconLinkOutlineRegular size={14} />
                </a>
              )}
            </div>
          )
        : (
            <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.noKeyRequired')}</p>
          )}

      {showProxy && (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="up-base-url">{t('lobe.providerModels.config.baseURL.title')}</FieldLabel>
          <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.baseURLDescription')}</p>
          <div className="flex flex-wrap gap-2">
            <Input
              id="up-base-url"
              value={baseURL}
              onChange={event => setBaseURL(event.target.value)}
              placeholder={t('lobe.providerModels.config.baseURL.placeholder')}
              disabled={busy !== null}
              className="min-w-0 flex-1"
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
          <div className="flex flex-col gap-0.5">
            <span className="text-[14px] font-normal leading-[22px] text-[var(--dsw-alias-label-primary)]">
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
          <div className="flex flex-col gap-0.5">
            <span className="text-[14px] font-normal leading-[22px] text-[var(--dsw-alias-label-primary)]">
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

      {checkOptions.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[14px] font-normal leading-[22px] text-[var(--dsw-alias-label-primary)]">
                {t('lobe.providerModels.config.checker.title')}
              </span>
              <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.checkHint')}</span>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              <SelectMenu
                ariaLabel={t('lobe.providerModels.config.checker.title')}
                value={selectedCheckModel}
                options={checkOptions.map(model => ({ value: model.id, label: model.displayName || model.id }))}
                onChange={value => void saveConfigPatch({ checkModel: value }, null)}
                disabled={busy !== null || checkStatus === 'checking'}
                className="w-[180px]"
              />
              <Button
                variant="outline"
                disabled={busy !== null || checkStatus === 'checking' || apiKey.trim().length > 0 || baseURLDirty || selectedCheckModel.length === 0}
                onClick={() => void runCheck()}
              >
                {checkStatus === 'checking' ? t('status.checking') : t('provider.check')}
              </Button>
            </div>
          </div>
          {(apiKey.trim().length > 0 || baseURLDirty) && (
            <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-state-warn-label)]">{t('provider.checkSaveFirst')}</p>
          )}
          {checkStatus === 'passed' && <Alert tone="success">{t('provider.checkPass')}</Alert>}
          {checkStatus === 'failed' && <Alert>{t('provider.checkFail', { message: checkError })}</Alert>}
        </div>
      )}
    </div>
  )
}
