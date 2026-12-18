import type { ReactElement } from 'react'
import type { OAuthStatusView } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useState } from 'react'
import { fetchClientState, oauthRequest } from '../api'
import { Button, Input, Tag } from '../components/official'
import { Alert } from './controls'
import { SelectMenu } from './SelectMenu'

export interface OAuthPanelProps {
  providerId: string
  t: ClientTranslate
  onUpdated: (payload: Awaited<ReturnType<typeof fetchClientState>>) => void
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function OAuthPanel({ providerId, t, onUpdated }: OAuthPanelProps): ReactElement {
  const [status, setStatus] = useState<OAuthStatusView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState('')
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    let alive = true
    setStatus(null)
    setError(null)
    setConfirming(false)
    void oauthRequest(providerId, 'status').then(
      (next) => {
        if (alive)
          setStatus(next)
      },
      (cause: unknown) => {
        if (alive)
          setError(messageOf(cause))
      },
    )
    return () => {
      alive = false
    }
  }, [providerId])

  useEffect(() => {
    if (status === null || (status.state !== 'running' && status.state !== 'prompt'))
      return
    const timer = window.setInterval(() => {
      void oauthRequest(providerId, 'status').then(
        async (next) => {
          setStatus(next)
          if (next.signedIn) {
            try {
              onUpdated(await fetchClientState())
            }
            catch {
              // The login itself succeeded; a later data refresh can catch up.
            }
          }
        },
        (cause: unknown) => { setError(messageOf(cause)) },
      )
    }, 1500)
    return () => {
      window.clearInterval(timer)
    }
  }, [providerId, status?.state, onUpdated])

  async function act(action: 'start' | 'answer' | 'cancel' | 'sign-out', value?: string): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const next = await oauthRequest(providerId, action, value)
      setStatus(next)
      setAnswer('')
      if (next.signedIn) {
        try {
          onUpdated(await fetchClientState())
        }
        catch {
          // The login itself succeeded; a later data refresh can catch up.
        }
      }
      if (action === 'start') {
        setError(null)
      }
    }
    catch (cause) {
      setError(messageOf(cause))
    }
    finally {
      setBusy(false)
    }
  }

  if (status === null) {
    return error !== null ? <Alert>{error}</Alert> : <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.oauthLoading')}</p>
  }

  const active = status.state === 'running' || status.state === 'prompt'

  function disconnect(): void {
    setConfirming(false)
    void act('sign-out')
  }

  return (
    <div className="flex flex-col gap-2">
      {error !== null && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[14px] leading-[22px] text-[var(--dsw-alias-label-primary)]">{t('lobe.providerModels.config.oauth.title')}</span>
          <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.oauthHint')}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {status.signedIn
            ? (
                <>
                  <Tag tone="success">{t('lobe.providerModels.config.oauth.connected')}</Tag>
                  <Button variant="ghost" className="text-[var(--dsw-alias-state-error-primary)]" disabled={busy || active} onClick={() => setConfirming(true)}>
                    {t('provider.oauthDisconnect')}
                  </Button>
                </>
              )
            : active
              ? (
                  <Button variant="outline" disabled={busy} onClick={() => void act('cancel')}>
                    {t('lobe.providerModels.config.oauth.cancel')}
                  </Button>
                )
              : (
                  <Button
                    variant="primary"
                    disabled={busy || !status.available}
                    onClick={() => void act('start')}
                  >
                    {t('lobe.providerModels.config.oauth.connect')}
                  </Button>
                )}
        </div>
      </div>

      {!status.available && !status.signedIn && (
        <Alert tone="info">{t('provider.oauthUnavailable')}</Alert>
      )}

      {confirming && status.signedIn && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">
            {t('lobe.providerModels.config.oauth.disconnectConfirm')}
          </span>
          <Button variant="ghost" className="text-[var(--dsw-alias-state-error-primary)]" disabled={busy} onClick={disconnect}>
            {t('provider.oauthDisconnect')}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>{t('action.cancel')}</Button>
        </div>
      )}

      {active && status.message !== undefined && (
        <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{status.message}</p>
      )}
      {active && status.code !== undefined && (
        <div className="flex flex-col gap-1">
          <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.oauthCode')}</span>
          <code className="rounded-[var(--dsw-radius-md)] bg-[var(--dsw-alias-bg-layer-2)] px-4 py-3 text-center font-mono text-[22px] font-semibold tracking-[0.25em] text-[var(--dsw-alias-label-primary)]">
            {status.code}
          </code>
        </div>
      )}
      {active && status.url !== undefined && (
        <div>
          <a href={status.url} target="_blank" rel="noreferrer" className="text-[13px] leading-5 text-[var(--dsw-alias-brand-text)] hover:underline">
            {t('provider.oauthOpen')}
          </a>
        </div>
      )}
      {active && status.state === 'running' && status.message === undefined && (
        <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.oauthPolling')}</p>
      )}
      {status.state === 'failed' && status.error !== undefined && (
        <Alert>{status.error}</Alert>
      )}
      {status.prompt !== undefined && active && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{status.prompt.message}</span>
          {status.prompt.kind === 'select'
            ? (
                <SelectMenu
                  value={answer}
                  placeholder={t('provider.oauthChoose')}
                  options={(status.prompt.options ?? []).map(option => ({ value: option.id, label: option.label }))}
                  onChange={value => void act('answer', value)}
                  ariaLabel={status.prompt.message}
                  disabled={busy}
                  className="w-full"
                />
              )
            : (
                <div className="flex gap-2">
                  <Input
                    type={status.prompt.kind === 'secret' ? 'password' : 'text'}
                    value={answer}
                    onChange={event => setAnswer(event.target.value)}
                    placeholder={status.prompt.placeholder}
                    disabled={busy}
                    className="min-w-0 flex-1"
                  />
                  <Button variant="primary" disabled={busy || answer.length === 0} onClick={() => void act('answer', answer)}>{t('action.save')}</Button>
                </div>
              )}
        </div>
      )}
    </div>
  )
}
