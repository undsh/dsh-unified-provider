import type { ReactElement } from 'react'
import type { OAuthStatusView } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useRef, useState } from 'react'
import { fetchClientState, oauthRequest } from '../api'
import { Button, Input, Tag } from '../components/official'
import { SelectMenu } from './SelectMenu'
import { useToast } from './toast'

export interface OAuthPanelProps {
  providerId: string
  t: ClientTranslate
  onUpdated: (payload: Awaited<ReturnType<typeof fetchClientState>>) => void
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function openOAuthUrl(url: string, popupRef: React.MutableRefObject<Window | null>, openedUrlRef: React.MutableRefObject<string | null>): void {
  if (openedUrlRef.current === url)
    return
  openedUrlRef.current = url
  const popup = popupRef.current
  if (popup !== null && !popup.closed) {
    popup.location.href = url
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function OAuthPanel({ providerId, t, onUpdated }: OAuthPanelProps): ReactElement {
  const showToast = useToast()
  const [status, setStatus] = useState<OAuthStatusView | null>(null)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState('')
  const [confirming, setConfirming] = useState(false)
  const popupRef = useRef<Window | null>(null)
  const openedUrlRef = useRef<string | null>(null)

  useEffect(() => {
    let alive = true
    setStatus(null)
    setConfirming(false)
    void oauthRequest(providerId, 'status').then(
      (next) => {
        if (alive)
          setStatus(next)
      },
      (cause: unknown) => {
        if (alive) {
          const message = messageOf(cause)
          setStatus({ providerId, state: 'failed', signedIn: false, available: false, error: message })
          showToast(message, 'error')
        }
      },
    )
    return () => {
      alive = false
    }
  }, [providerId, showToast])

  useEffect(() => {
    if (status === null || (status.state !== 'running' && status.state !== 'prompt'))
      return
    const timer = window.setInterval(() => {
      void oauthRequest(providerId, 'status').then(
        async (next) => {
          if (next.url !== undefined)
            openOAuthUrl(next.url, popupRef, openedUrlRef)
          setStatus(next)
          if (next.state === 'authorized')
            showToast(t('lobe.providerModels.config.oauth.authorized'), 'success')
          if (next.signedIn) {
            try {
              onUpdated(await fetchClientState())
            }
            catch {
              // The login itself succeeded; a later data refresh can catch up.
            }
          }
        },
        (cause: unknown) => {
          const message = messageOf(cause)
          showToast(message, 'error')
          setStatus(current => (current === null ? current : { ...current, state: 'failed', error: message }))
        },
      )
    }, 1500)
    return () => {
      window.clearInterval(timer)
    }
  }, [providerId, status?.state, onUpdated, showToast, t])

  async function act(action: 'start' | 'answer' | 'cancel' | 'sign-out', value?: string): Promise<void> {
    setBusy(true)
    if (action === 'start') {
      openedUrlRef.current = null
      popupRef.current = window.open('about:blank', `dsh-unified-provider-oauth-${providerId}`, 'popup=yes,width=600,height=760')
      if (popupRef.current !== null)
        popupRef.current.opener = null
    }
    try {
      const next = await oauthRequest(providerId, action, value)
      if (next.url !== undefined)
        openOAuthUrl(next.url, popupRef, openedUrlRef)
      if (next.state === 'failed' || next.state === 'cancelled' || action === 'cancel' || action === 'sign-out') {
        popupRef.current?.close()
        popupRef.current = null
      }
      setStatus(next)
      setAnswer('')
      if (next.state === 'failed' && next.error !== undefined)
        showToast(next.error, 'error')
      if (next.signedIn) {
        try {
          onUpdated(await fetchClientState())
        }
        catch {
          // The login itself succeeded; a later data refresh can catch up.
        }
      }
    }
    catch (cause) {
      showToast(messageOf(cause), 'error')
      popupRef.current?.close()
      popupRef.current = null
    }
    finally {
      setBusy(false)
    }
  }

  useEffect(() => () => {
    popupRef.current?.close()
  }, [])

  if (status === null) {
    return <p className="m-0 text-center text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.oauthLoading')}</p>
  }

  const active = status.state === 'running' || status.state === 'prompt'

  function disconnect(): void {
    setConfirming(false)
    void act('sign-out')
  }

  return (
    <div className="flex flex-col gap-2">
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
                    disabled={busy}
                    title={status.available ? undefined : t('provider.oauthUnavailable')}
                    onClick={() => void act('start')}
                  >
                    {t('lobe.providerModels.config.oauth.connect')}
                  </Button>
                )}
        </div>
      </div>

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
        <p className="m-0 text-center text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{status.message}</p>
      )}
      {active && status.code !== undefined && (
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.oauthCode')}</span>
          <code className="rounded-[var(--dsw-radius-md)] bg-[var(--dsw-alias-bg-layer-2)] px-4 py-3 text-center font-mono text-[22px] font-semibold tracking-[0.25em] text-[var(--dsw-alias-label-primary)]">
            {status.code}
          </code>
        </div>
      )}
      {active && status.url !== undefined && (
        <div className="text-center">
          <a href={status.url} target="_blank" rel="noreferrer" className="text-[13px] leading-5 text-[var(--dsw-alias-brand-text)] hover:underline">
            {t('provider.oauthOpen')}
          </a>
        </div>
      )}
      {active && status.state === 'running' && status.message === undefined && (
        <p className="m-0 text-center text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.oauthPolling')}</p>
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
