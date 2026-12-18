import type { ReactElement } from 'react'
import type { NearTokenModelsState, NearTokenStatus } from '../../types/neartoken'
import type { ClientTranslate } from '../locales'
import type { NearTokenSummary } from '../neartoken'
import type { NearTokenInstallOutcome } from '../neartoken-install'
import { useEffect, useRef, useState } from 'react'
import {
  isNearTokenModelEnabled,
  nextNearTokenWhitelist,
} from '../../lib/neartoken'
import { Button, IconRefreshOutlineRegular, Switch, Tag } from '../components/official'
import {
  beginNearTokenAuthorization,
  cancelNearTokenAuthorization,
  fetchNearTokenModels,
  fetchNearTokenStatus,
  logoutNearToken,
  NearTokenUnavailableError,
  openNearTokenBrowser,
  saveNearTokenModels,
} from '../neartoken'
import { useToast } from './toast'

type Phase = 'loading' | 'missing' | 'ready' | 'error'

export interface NearTokenPanelProps {
  t: ClientTranslate
  onSummaryChange?: (summary: NearTokenSummary) => void
  installPlugin?: () => Promise<NearTokenInstallOutcome>
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function formatTokens(value: number | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
    return null
  if (value >= 1_000_000)
    return `${Number((value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1))}M`
  if (value >= 1000)
    return `${Number((value / 1000).toFixed(value % 1000 === 0 ? 0 : 1))}K`
  return String(value)
}

export function NearTokenPanel({ t, onSummaryChange, installPlugin }: NearTokenPanelProps): ReactElement {
  const showToast = useToast()
  const [phase, setPhase] = useState<Phase>('loading')
  const [status, setStatus] = useState<NearTokenStatus | null>(null)
  const [models, setModels] = useState<NearTokenModelsState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [modelsError, setModelsError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [busyModel, setBusyModel] = useState<string | null>(null)
  const [installBusy, setInstallBusy] = useState(false)
  const [installOutcome, setInstallOutcome] = useState<NearTokenInstallOutcome | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [modelsReloadKey, setModelsReloadKey] = useState(0)
  const wasConfigured = useRef(false)

  useEffect(() => {
    let alive = true
    setPhase('loading')
    setError(null)
    void fetchNearTokenStatus().then(
      (next) => {
        if (!alive)
          return
        wasConfigured.current = next.configured
        setStatus(next)
        setPhase('ready')
        setInstallOutcome(null)
        onSummaryChange?.({ installed: true, configured: next.configured })
      },
      (cause: unknown) => {
        if (!alive)
          return
        if (cause instanceof NearTokenUnavailableError) {
          setStatus(null)
          setPhase('missing')
          onSummaryChange?.({ installed: false, configured: false })
          return
        }
        setPhase('error')
        setError(messageOf(cause))
      },
    )
    return () => {
      alive = false
    }
  }, [reloadKey, onSummaryChange])

  const pendingCode = status?.pending?.userCode

  useEffect(() => {
    if (phase !== 'ready' || pendingCode === undefined)
      return
    let alive = true
    const tick = async (): Promise<void> => {
      try {
        const next = await fetchNearTokenStatus()
        if (!alive)
          return
        const becameConfigured = next.configured && !wasConfigured.current
        wasConfigured.current = next.configured
        setStatus(next)
        setError(next.error ?? null)
        onSummaryChange?.({ installed: true, configured: next.configured })
        if (becameConfigured)
          showToast(t('provider.neartoken.signedInToast'), 'success')
      }
      catch (cause) {
        if (!alive)
          return
        if (cause instanceof NearTokenUnavailableError) {
          setStatus(null)
          setModels(null)
          setPhase('missing')
          onSummaryChange?.({ installed: false, configured: false })
          return
        }
        setError(messageOf(cause))
      }
    }
    const timer = window.setInterval(() => {
      void tick()
    }, 2000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [phase, pendingCode, onSummaryChange, showToast, t])

  const configured = status?.configured === true

  useEffect(() => {
    setModelsError(null)
    if (!configured) {
      setModels(null)
      return
    }
    let alive = true
    void fetchNearTokenModels().then(
      (next) => {
        if (alive)
          setModels(next)
      },
      (cause: unknown) => {
        if (alive)
          setModelsError(messageOf(cause))
      },
    )
    return () => {
      alive = false
    }
  }, [configured, modelsReloadKey])

  function fail(cause: unknown): void {
    if (cause instanceof NearTokenUnavailableError) {
      setStatus(null)
      setModels(null)
      setPhase('missing')
      onSummaryChange?.({ installed: false, configured: false })
      return
    }
    showToast(t('provider.neartoken.actionFailed', { message: messageOf(cause) }), 'error')
  }

  async function refreshAfterAction(): Promise<void> {
    const next = await fetchNearTokenStatus()
    wasConfigured.current = next.configured
    setStatus(next)
    setPhase('ready')
    setError(next.error ?? null)
    onSummaryChange?.({ installed: true, configured: next.configured })
  }

  async function connect(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await beginNearTokenAuthorization()
      await refreshAfterAction()
    }
    catch (cause) {
      fail(cause)
    }
    finally {
      setBusy(false)
    }
  }

  async function cancel(): Promise<void> {
    setBusy(true)
    try {
      await cancelNearTokenAuthorization()
      await refreshAfterAction()
    }
    catch (cause) {
      fail(cause)
    }
    finally {
      setBusy(false)
    }
  }

  async function disconnect(): Promise<void> {
    setConfirming(false)
    setBusy(true)
    try {
      await logoutNearToken()
      await refreshAfterAction()
      showToast(t('provider.neartoken.signedOutToast'), 'success')
    }
    catch (cause) {
      fail(cause)
    }
    finally {
      setBusy(false)
    }
  }

  async function openBrowser(): Promise<void> {
    try {
      await openNearTokenBrowser()
    }
    catch (cause) {
      if (cause instanceof NearTokenUnavailableError)
        fail(cause)
      else
        showToast(t('provider.neartoken.openFailed', { message: messageOf(cause) }), 'error')
    }
  }

  async function copyLink(): Promise<void> {
    const address = status?.pending?.verificationUriComplete
    if (address === undefined)
      return
    try {
      await navigator.clipboard.writeText(address)
      showToast(t('provider.neartoken.copied'), 'success')
    }
    catch {
      showToast(t('provider.neartoken.copyFailed'), 'error')
    }
  }

  async function toggleModel(modelId: string, enabled: boolean): Promise<void> {
    if (models === null)
      return
    let whitelist: string[]
    try {
      whitelist = nextNearTokenWhitelist(models, modelId, enabled)
    }
    catch (cause) {
      showToast(messageOf(cause), 'error')
      return
    }
    setBusyModel(modelId)
    try {
      await saveNearTokenModels(whitelist)
      setModels({ ...models, enabled: whitelist })
    }
    catch (cause) {
      if (cause instanceof NearTokenUnavailableError)
        fail(cause)
      else
        showToast(t('provider.neartoken.modelsSaveFailed', { message: messageOf(cause) }), 'error')
    }
    finally {
      setBusyModel(null)
    }
  }

  async function runInstall(): Promise<void> {
    if (installPlugin === undefined) {
      setInstallOutcome({ kind: 'failed', message: 'plugin-manager-unavailable' })
      return
    }
    setInstallBusy(true)
    setInstallOutcome(null)
    try {
      const outcome = await installPlugin()
      setInstallOutcome(outcome)
      if (outcome.kind === 'ready')
        setReloadKey(value => value + 1)
    }
    catch (cause) {
      setInstallOutcome({ kind: 'failed', message: messageOf(cause) })
    }
    finally {
      setInstallBusy(false)
    }
  }

  function installMessage(outcome: NearTokenInstallOutcome): { text: string, error: boolean } {
    switch (outcome.kind) {
      case 'reload-required':
        return { text: t('provider.neartoken.installReload'), error: false }
      case 'restart-required':
        return { text: t('provider.neartoken.installRestart'), error: false }
      case 'ready':
        return { text: t('provider.neartoken.installReady'), error: false }
      case 'failed':
        return { text: t('provider.neartoken.installFailed', { message: outcome.message }), error: true }
    }
  }

  if (phase === 'loading')
    return <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.neartoken.loading')}</p>

  if (phase === 'missing') {
    const installNotice = installOutcome === null ? undefined : installMessage(installOutcome)
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {installPlugin !== undefined && (
            <Button variant="primary" disabled={installBusy} onClick={() => void runInstall()}>
              {installBusy ? t('provider.neartoken.installing') : t('provider.neartoken.installButton')}
            </Button>
          )}
          {(installOutcome?.kind === 'reload-required' || installOutcome?.kind === 'ready') && (
            <Button variant="outline" onClick={() => window.location.reload()}>{t('provider.neartoken.reloadPage')}</Button>
          )}
        </div>
        {installNotice !== undefined && (
          <p role="status" className={installNotice.error ? 'm-0 text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]' : 'm-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]'}>
            {installNotice.text}
          </p>
        )}
      </div>
    )
  }

  if (status === null) {
    return (
      <div className="flex flex-col gap-2 rounded-[var(--dsw-radius-lg)] border-[0.5px] border-[var(--dsw-alias-border-l2)] px-3.5 py-3">
        <p role="alert" className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">{t('provider.neartoken.statusError', { message: error ?? '' })}</p>
        <div>
          <Button variant="outline" size="sm" icon={<IconRefreshOutlineRegular />} onClick={() => setReloadKey(value => value + 1)}>{t('action.retry')}</Button>
        </div>
      </div>
    )
  }

  const pending = status.pending
  const account = status.account
  const pendingMinutes = pending === undefined ? 0 : Math.max(1, Math.round((pending.expiresAt - Date.now()) / 60_000))
  const enabledCount = models === null
    ? 0
    : models.enabled.length === 0
      ? models.models.length
      : models.models.filter(model => models.enabled.includes(model.model)).length

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-0.5">
        <span className="text-[14px] leading-[22px] text-[var(--dsw-alias-label-primary)]">{t('provider.neartoken.sectionTitle')}</span>
        <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('provider.neartoken.hint')}</span>
      </div>

      {error !== null && (
        <p role="alert" className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">{error}</p>
      )}

      {status.configured
        ? (
            <div className="flex flex-col gap-2 rounded-[var(--dsw-radius-lg)] border-[0.5px] border-[var(--dsw-alias-border-l2)] px-3.5 py-3">
              <div className="flex items-start gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <span className="text-[14px] font-medium leading-[22px] text-[var(--dsw-alias-label-primary)]">
                    {account === undefined ? t('provider.neartoken.accountTitle') : account.displayName || account.username || t('provider.neartoken.accountTitle')}
                  </span>
                  {account !== undefined && account.username.length > 0 && account.username !== account.displayName && (
                    <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">
                      @
                      {account.username}
                    </span>
                  )}
                  <Tag tone="success">{t('provider.neartoken.signedIn')}</Tag>
                  {account !== undefined && account.group.length > 0 && <Tag tone="neutral">{account.group}</Tag>}
                </div>
                {confirming
                  ? (
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">{t('provider.neartoken.disconnectConfirm')}</span>
                        <Button variant="ghost" size="sm" className="text-[var(--dsw-alias-state-error-primary)]" disabled={busy} onClick={() => void disconnect()}>{t('provider.neartoken.disconnect')}</Button>
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>{t('action.cancel')}</Button>
                      </div>
                    )
                  : (
                      <Button variant="ghost" size="sm" className="ml-auto shrink-0 text-[var(--dsw-alias-state-error-primary)]" disabled={busy} onClick={() => setConfirming(true)}>{t('provider.neartoken.disconnect')}</Button>
                    )}
              </div>
              {account !== undefined && (
                <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-1 text-[12px] leading-[18px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--dsw-alias-label-tertiary)]">{t('provider.neartoken.balance')}</dt>
                    <dd className="m-0 text-[var(--dsw-alias-label-primary)]">{account.balance}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--dsw-alias-label-tertiary)]">{t('provider.neartoken.used')}</dt>
                    <dd className="m-0 text-[var(--dsw-alias-label-primary)]">{account.used}</dd>
                  </div>
                </dl>
              )}
              {account?.vouchers !== undefined && account.vouchers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
                  <span>{t('provider.neartoken.vouchers')}</span>
                  {account.vouchers.map(voucher => (
                    <Tag key={`${voucher.group}-${voucher.groupId}`} tone="neutral">
                      {voucher.group}
                      {' '}
                      {voucher.amount}
                    </Tag>
                  ))}
                </div>
              )}
            </div>
          )
        : pending === undefined
          ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" disabled={busy} onClick={() => void connect()}>
                  {busy ? t('provider.neartoken.loginPending') : t('provider.neartoken.login')}
                </Button>
              </div>
            )
          : null}

      {pending !== undefined && (
        <div className="flex flex-col gap-2 rounded-[var(--dsw-radius-lg)] border-[0.5px] border-[var(--dsw-alias-border-l2)] px-3.5 py-3">
          <span className="text-[13px] leading-[20px] text-[var(--dsw-alias-label-primary)]">{t('provider.neartoken.waiting')}</span>
          <div className="flex flex-wrap items-center gap-3">
            <code className="rounded-[var(--dsw-radius-md)] bg-[var(--dsw-alias-bg-layer-2)] px-4 py-2 font-mono text-[22px] font-semibold tracking-[0.25em] text-[var(--dsw-alias-label-primary)]">
              {pending.userCode}
            </code>
            <span className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.neartoken.expires', { minutes: pendingMinutes })}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={busy} onClick={() => void openBrowser()}>{t('provider.neartoken.openBrowser')}</Button>
            <Button variant="outline" disabled={busy} onClick={() => void copyLink()}>{t('provider.neartoken.copyLink')}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => void cancel()}>{t('provider.neartoken.cancel')}</Button>
          </div>
          <a href={pending.verificationUriComplete} target="_blank" rel="noreferrer" className="break-all text-[12px] leading-[18px] text-[var(--dsw-alias-brand-text)] hover:underline">
            {pending.verificationUriComplete}
          </a>
        </div>
      )}

      {status.configured && (
        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="m-0 text-[14px] font-medium leading-[22px] text-[var(--dsw-alias-label-primary)]">{t('provider.neartoken.modelsTitle')}</h3>
            {models !== null && <Tag tone="neutral">{t('provider.neartoken.modelsCount', { enabled: enabledCount, total: models.models.length })}</Tag>}
            <Button
              variant="ghost"
              size="sm"
              icon={<IconRefreshOutlineRegular />}
              aria-label={t('action.retry')}
              title={t('action.retry')}
              disabled={busyModel !== null}
              onClick={() => setModelsReloadKey(value => value + 1)}
            />
          </div>
          <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.neartoken.modelsHint')}</p>
          {modelsError !== null
            ? <p role="alert" className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">{t('provider.neartoken.modelsLoadFailed', { message: modelsError })}</p>
            : models === null
              ? <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.loadingModels')}</p>
              : models.models.length === 0
                ? <p className="m-0 text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.neartoken.modelsEmpty')}</p>
                : (
                    <div className="flex max-h-[420px] flex-col gap-1.5 overflow-y-auto pr-1">
                      {models.models.map((model) => {
                        const enabled = isNearTokenModelEnabled(models, model.model)
                        const context = formatTokens(model.contextWindow)
                        return (
                          <div key={model.model} className="flex items-center gap-3 rounded-[var(--dsw-radius-lg)] border-[0.5px] border-[var(--dsw-alias-border-l4)] py-1.5 pl-3 pr-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <span className="truncate text-[13px] font-medium leading-5 text-[var(--dsw-alias-label-primary)]">{model.model}</span>
                                {model.minRatio !== undefined && (
                                  <Tag tone="neutral">
                                    {model.minRatio}
                                    x
                                  </Tag>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] leading-4 text-[var(--dsw-alias-label-tertiary)]">
                                <span>{t('provider.neartoken.modelGroups', { count: model.groups.length })}</span>
                                {context !== null && (
                                  <span>
                                    ·
                                    {context}
                                  </span>
                                )}
                                {model.input?.includes('image') === true && (
                                  <span>
                                    ·
                                    {t('provider.modelVisionLabel')}
                                  </span>
                                )}
                              </div>
                            </div>
                            <Switch
                              checked={enabled}
                              disabled={busyModel !== null}
                              onChange={checked => void toggleModel(model.model, checked)}
                              label={model.model}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )}
        </section>
      )}
    </div>
  )
}
