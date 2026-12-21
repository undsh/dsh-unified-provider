import type { ReactElement } from 'react'
import type { CatalogModel, CatalogProvider, ProviderState } from '../../types/provider'
import type { ClientStatePayload, CredentialView } from '../api'
import type { ClientTranslate } from '../locales'
import type { HeaderRow } from './ProviderHeaders'
import { useState } from 'react'
import { supportsProviderHeaders } from '../../utils/provider-protocol'
import { checkProviderRequest, setProviderApiKeyRequest, updateProviderConfigRequest } from '../api'
import { Button, IconLinkOutlineRegular, Input, Switch, Tag } from '../components/official'
import { providerNeedsKey } from '../data'
import { ProviderHeaders } from './ProviderHeaders'
import { SelectMenu } from './SelectMenu'
import { useToast } from './toast'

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

function FieldLabel({ htmlFor, children }: { htmlFor: string, children: string }): ReactElement {
  return (
    <label htmlFor={htmlFor} className="text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
      {children}
    </label>
  )
}

export function ProviderConfigForm({ provider, providerState, checkModels, credentials, t, onUpdated }: ProviderConfigFormProps): ReactElement {
  const showToast = useToast()
  const [apiKey, setApiKey] = useState('')
  const [baseURLDraft, setBaseURLDraft] = useState<string | null>(null)
  const [headerDraft, setHeaderDraft] = useState<HeaderRow[] | null>(null)
  const [busy, setBusy] = useState<'key' | 'config' | null>(null)
  const [checkStatus, setCheckStatus] = useState<'idle' | 'checking'>('idle')
  const config = providerState?.config ?? {}
  const needsKey = providerNeedsKey(provider)
  const configuredBaseURL = typeof config.baseURL === 'string' ? config.baseURL : ''
  const defaultBaseURL = typeof provider.defaultBaseURL === 'string' ? provider.defaultBaseURL : ''
  const settings = provider.settings ?? {}
  const showProxy = settings.proxyUrl !== undefined && settings.proxyUrl !== false
  const supportResponses = settings.supportResponsesApi === true
  const enableResponseApi = config.enableResponseApi === true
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

  const baseURL = baseURLDraft ?? configuredBaseURL
  const baseURLDirty = baseURL.trim() !== configuredBaseURL
  const unsaved = apiKey.trim().length > 0 || baseURLDirty || headerDraft !== null

  async function saveApiKey(): Promise<void> {
    const value = apiKey.trim()
    if (value.length === 0)
      return
    setBusy('key')
    try {
      onUpdated(await setProviderApiKeyRequest(provider.id, value))
      setApiKey('')
      showToast(`${t('action.save')} ${t('lobe.providerModels.config.apiKey.title')}`, 'success')
    }
    catch (cause) {
      showToast(t('error.save', { message: messageOf(cause) }), 'error')
    }
    finally {
      setBusy(null)
    }
  }

  async function removeApiKey(): Promise<void> {
    setBusy('key')
    try {
      onUpdated(await setProviderApiKeyRequest(provider.id, null))
      showToast(t('provider.apiKeyRemove'), 'success')
    }
    catch (cause) {
      showToast(t('error.save', { message: messageOf(cause) }), 'error')
    }
    finally {
      setBusy(null)
    }
  }

  async function runCheck(): Promise<void> {
    setCheckStatus('checking')
    try {
      const result = await checkProviderRequest(provider.id)
      if (result.ok) {
        showToast(t('provider.checkPass'), 'success')
      }
      else {
        showToast(t('provider.checkFail', { message: result.error ?? '' }), 'error')
      }
    }
    catch (cause) {
      showToast(t('provider.checkFail', { message: messageOf(cause) }), 'error')
    }
    finally {
      setCheckStatus('idle')
    }
  }

  async function saveConfigPatch(patch: Record<string, unknown>, field: string | null): Promise<void> {
    setBusy('config')
    try {
      onUpdated(await updateProviderConfigRequest(provider.id, patch))
      if ('baseURL' in patch)
        setBaseURLDraft(null)
      if ('headers' in patch)
        setHeaderDraft(null)
      if (field !== null)
        showToast(`${t('action.save')} ${field}`, 'success')
    }
    catch (cause) {
      showToast(t('error.save', { message: messageOf(cause) }), 'error')
    }
    finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {needsKey
        ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <FieldLabel htmlFor="up-api-key">{t('lobe.providerModels.config.apiKey.title')}</FieldLabel>
                  {typeof provider.apiKeyUrl === 'string' && provider.apiKeyUrl.length > 0 && (
                    <a
                      href={provider.apiKeyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] leading-[18px] text-[var(--dsw-alias-brand-text)] hover:underline"
                    >
                      {t('lobe.providerModels.config.helpDoc')}
                      <IconLinkOutlineRegular size={14} />
                    </a>
                  )}
                </div>
                {credentials.configured && <Tag tone="success">{t('provider.apiKeyConfigured')}</Tag>}
              </div>
              <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
                {t('provider.apiKeyHelp', { name: provider.name })}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="up-api-key"
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={event => setApiKey(event.target.value)}
                  disabled={busy !== null}
                  placeholder={credentials.configured ? t('provider.apiKeyNew') : t('provider.apiKeyPlaceholder', { name: provider.name })}
                  className="box-border h-9! min-w-0 flex-1"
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
            </div>
          )
        : (
            <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.noKeyRequired')}</p>
          )}

      {showProxy && (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="up-base-url">{t('lobe.providerModels.config.baseURL.title')}</FieldLabel>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="up-base-url"
              value={baseURL}
              onChange={event => setBaseURLDraft(event.target.value)}
              placeholder={defaultBaseURL || t('lobe.providerModels.config.baseURL.placeholder')}
              disabled={busy !== null || headerDraft !== null}
              className="box-border h-9! min-w-0 flex-1"
            />
            <Button
              variant="outline"
              disabled={busy !== null || !baseURLDirty || headerDraft !== null}
              onClick={() => void saveConfigPatch({ baseURL: baseURL.trim().length === 0 ? null : baseURL.trim() }, t('lobe.providerModels.config.baseURL.title'))}
            >
              {t('action.save')}
            </Button>
          </div>
        </div>
      )}

      {supportsProviderHeaders(provider) && (
        <ProviderHeaders
          headers={config.headers}
          draft={headerDraft}
          onChange={setHeaderDraft}
          onSave={headers => void saveConfigPatch({ headers }, t('provider.headers'))}
          disabled={busy !== null || baseURLDirty}
          t={t}
        />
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
                disabled={busy !== null || checkStatus === 'checking' || unsaved || selectedCheckModel.length === 0}
                onClick={() => void runCheck()}
              >
                {checkStatus === 'checking' ? t('status.checking') : t('provider.check')}
              </Button>
            </div>
          </div>
          {unsaved && (
            <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-state-warn-label)]">{t('provider.checkSaveFirst')}</p>
          )}
        </div>
      )}
    </div>
  )
}
