import type { ReactElement } from 'react'
import type { ClientStatePayload, CreateCustomProviderInput } from '../api'
import type { ClientTranslate } from '../locales'
import { useState } from 'react'
import { createCustomProviderRequest } from '../api'
import { Button, Input, Modal } from '../components/official'
import { SelectMenu } from './SelectMenu'
import { useToast } from './toast'

const SDK_OPTIONS = ['openai', 'anthropic', 'google', 'ollama', 'router'] as const
const SDK_LABEL_KEYS: Record<string, Parameters<ClientTranslate>[0]> = {
  openai: 'provider.sdk.openai',
  anthropic: 'provider.sdk.anthropic',
  google: 'provider.sdk.google',
  ollama: 'provider.sdk.ollama',
  router: 'provider.sdk.router',
}

function Field({ label, hint, hintError, children }: { label: string, hint?: string, hintError?: boolean, children: ReactElement }): ReactElement {
  return (
    <label className="flex flex-col gap-1.5 text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
      {label}
      {children}
      {hint !== undefined && (
        <span className={hintError === true ? 'font-normal text-[var(--dsw-alias-state-error-primary)]' : 'font-normal text-[var(--dsw-alias-label-tertiary)]'}>
          {hint}
        </span>
      )}
    </label>
  )
}

export interface CreateProviderModalProps {
  t: ClientTranslate
  onCancel: () => void
  onCreated: (payload: ClientStatePayload, providerId: string) => void
}

interface FieldErrors {
  id?: string
  baseURL?: string
  logo?: string
}

export function CreateProviderModal({ t, onCancel, onCreated }: CreateProviderModalProps): ReactElement {
  const showToast = useToast()
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [logo, setLogo] = useState('')
  const [sdkType, setSdkType] = useState('openai')
  const [baseURL, setBaseURL] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)

  function clearFieldError(field: keyof FieldErrors): void {
    setFieldErrors(previous => previous[field] === undefined ? previous : { ...previous, [field]: undefined })
  }

  function changeId(value: string): void {
    setId(value)
    clearFieldError('id')
  }

  function changeLogo(value: string): void {
    setLogo(value)
    clearFieldError('logo')
  }

  function changeBaseURL(value: string): void {
    setBaseURL(value)
    clearFieldError('baseURL')
  }

  async function submit(): Promise<void> {
    const providerId = id.trim()
    const errors: FieldErrors = {}
    if (!/^[\d_a-z-]+$/u.test(providerId))
      errors.id = t('provider.idFieldHint')
    try {
      const url = new URL(baseURL.trim())
      if (url.protocol !== 'http:' && url.protocol !== 'https:')
        throw new Error('protocol')
    }
    catch {
      errors.baseURL = t('provider.baseURLDescription')
    }
    if (logo.trim().length > 0) {
      try {
        const url = new URL(logo.trim())
        if (url.protocol !== 'http:' && url.protocol !== 'https:')
          throw new Error('protocol')
      }
      catch {
        errors.logo = 'Logo URL'
      }
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0)
      return
    setBusy(true)
    try {
      const input: CreateCustomProviderInput = {
        id: providerId,
        sdkType,
        baseURL: baseURL.trim(),
        ...(name.trim().length > 0 ? { name: name.trim() } : {}),
        ...(description.trim().length > 0 ? { description: description.trim() } : {}),
        ...(logo.trim().length > 0 ? { logo: logo.trim() } : {}),
        ...(apiKey.trim().length > 0 ? { apiKey: apiKey.trim() } : {}),
      }
      onCreated(await createCustomProviderRequest(input), providerId)
    }
    catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      if (message.includes('ID 已存在'))
        setFieldErrors({ id: message })
      else
        showToast(message, 'error')
    }
    finally {
      setBusy(false)
    }
  }

  const valid = id.trim().length > 0 && baseURL.trim().length > 0

  return (
    <Modal
      open
      onClose={onCancel}
      title={t('provider.addTitle')}
      closeLabel={t('action.close')}
      className="w-[min(640px,100%)]!"
      footer={(
        <>
          <Button variant="ghost" disabled={busy} onClick={onCancel}>{t('action.cancel')}</Button>
          <Button variant="primary" disabled={busy || !valid} onClick={() => void submit()}>
            {busy ? t('status.saving') : t('provider.create')}
          </Button>
        </>
      )}
    >
      <div className="flex flex-col gap-3.5">
        <Field label={`${t('provider.id')} *`} hint={t('provider.idFieldHint')} hintError={fieldErrors.id !== undefined}>
          <Input value={id} onChange={event => changeId(event.target.value)} disabled={busy} placeholder="my-provider" autoCapitalize="none" spellCheck={false} aria-invalid={fieldErrors.id !== undefined} />
        </Field>
        <Field label={t('provider.name')}>
          <Input value={name} onChange={event => setName(event.target.value)} disabled={busy} placeholder={t('provider.name')} />
        </Field>
        <Field label={t('provider.descriptionField')}>
          <Input value={description} onChange={event => setDescription(event.target.value)} disabled={busy} />
        </Field>
        <Field label={t('provider.logoField')} hint={fieldErrors.logo} hintError={fieldErrors.logo !== undefined}>
          <Input value={logo} onChange={event => changeLogo(event.target.value)} disabled={busy} placeholder="https://example.com/logo.png" aria-invalid={fieldErrors.logo !== undefined} />
        </Field>
        <Field label={`${t('provider.protocol')} *`}>
          <SelectMenu
            value={sdkType}
            options={SDK_OPTIONS.map(value => ({ value, label: t(SDK_LABEL_KEYS[value]!) }))}
            onChange={setSdkType}
            ariaLabel={t('provider.protocol')}
            disabled={busy}
            className="w-full"
          />
        </Field>
        <Field label={`${t('lobe.providerModels.config.baseURL.title')} *`} hint={t('provider.baseURLDescription')} hintError={fieldErrors.baseURL !== undefined}>
          <Input value={baseURL} onChange={event => changeBaseURL(event.target.value)} disabled={busy} placeholder={t('lobe.providerModels.config.baseURL.placeholder')} aria-invalid={fieldErrors.baseURL !== undefined} />
        </Field>
        <Field label={t('lobe.providerModels.config.apiKey.title')}>
          <Input type="password" autoComplete="new-password" value={apiKey} onChange={event => setApiKey(event.target.value)} disabled={busy} placeholder={t('lobe.providerModels.config.apiKey.placeholder', { name: name.trim() || id.trim() || 'Provider' })} />
        </Field>
      </div>
    </Modal>
  )
}
