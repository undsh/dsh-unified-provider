import type { ReactElement } from 'react'
import type { CustomProviderDefinition } from '../../types/provider'
import type { ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import { useState } from 'react'
import { deleteCustomProviderRequest, updateCustomProviderRequest } from '../api'
import { Button, Input, Modal } from '../components/official'
import { Alert } from './controls'
import { SelectMenu } from './SelectMenu'

const SDK_OPTIONS = ['openai', 'anthropic', 'google', 'ollama', 'router'] as const
const SDK_LABEL_KEYS: Record<string, Parameters<ClientTranslate>[0]> = {
  openai: 'provider.sdk.openai',
  anthropic: 'provider.sdk.anthropic',
  google: 'provider.sdk.google',
  ollama: 'provider.sdk.ollama',
  router: 'provider.sdk.router',
}

function Field({ label, children }: { label: string, children: ReactElement }): ReactElement {
  return (
    <label className="flex flex-col gap-1.5 text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
      {label}
      {children}
    </label>
  )
}

export interface EditCustomProviderModalProps {
  providerId: string
  initial: CustomProviderDefinition
  t: ClientTranslate
  onCancel: () => void
  onUpdated: (payload: ClientStatePayload) => void
  onDeleted: (payload: ClientStatePayload) => void
}

export function EditCustomProviderModal({ providerId, initial, t, onCancel, onUpdated, onDeleted }: EditCustomProviderModalProps): ReactElement {
  const [name, setName] = useState(initial.name)
  const [description, setDescription] = useState(initial.description ?? '')
  const [logo, setLogo] = useState(initial.logo ?? '')
  const [sdkType, setSdkType] = useState(initial.sdkType)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function save(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      if (name.trim().length === 0) {
        setError(t('provider.name'))
        return
      }
      onUpdated(await updateCustomProviderRequest(providerId, {
        name: name.trim(),
        description: description.trim().length > 0 ? description.trim() : null,
        logo: logo.trim().length > 0 ? logo.trim() : null,
        sdkType,
      }))
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
    finally {
      setBusy(false)
    }
  }

  async function remove(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      onDeleted(await deleteCustomProviderRequest(providerId))
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
    finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onCancel}
      title={t('provider.editTitle')}
      closeLabel={t('action.close')}
      className="w-[min(560px,100%)]!"
      footer={confirmDelete
        ? (
            <>
              <span className="mr-auto text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">
                {t('provider.deleteProviderConfirm')}
              </span>
              <Button variant="ghost" disabled={busy} onClick={() => setConfirmDelete(false)}>{t('action.cancel')}</Button>
              <Button variant="primary" disabled={busy} onClick={() => void remove()}>{t('action.delete')}</Button>
            </>
          )
        : (
            <>
              <Button variant="ghost" className="mr-auto text-[var(--dsw-alias-state-error-primary)]" disabled={busy} onClick={() => setConfirmDelete(true)}>
                {t('action.delete')}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={onCancel}>{t('action.cancel')}</Button>
              <Button variant="primary" disabled={busy || name.trim().length === 0} onClick={() => void save()}>
                {busy ? t('status.saving') : t('action.save')}
              </Button>
            </>
          )}
    >
      <div className="flex flex-col gap-3.5">
        {error !== null && <Alert>{error}</Alert>}
        <Field label={t('provider.id')}>
          <Input value={providerId} disabled />
        </Field>
        <Field label={t('provider.name')}>
          <Input value={name} onChange={event => setName(event.target.value)} disabled={busy} />
        </Field>
        <Field label={t('provider.descriptionField')}>
          <Input value={description} onChange={event => setDescription(event.target.value)} disabled={busy} />
        </Field>
        <Field label={t('provider.logoField')}>
          <Input value={logo} onChange={event => setLogo(event.target.value)} disabled={busy} placeholder="https://example.com/logo.png" />
        </Field>
        <Field label={t('provider.protocol')}>
          <SelectMenu
            value={sdkType}
            options={SDK_OPTIONS.map(value => ({ value, label: t(SDK_LABEL_KEYS[value]!) }))}
            onChange={setSdkType}
            ariaLabel={t('provider.protocol')}
            disabled={busy}
            className="w-full"
          />
        </Field>
      </div>
    </Modal>
  )
}
