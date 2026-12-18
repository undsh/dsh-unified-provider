import type { ReactElement } from 'react'
import type { CatalogPayload, ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import type { NearTokenSummary } from '../neartoken'
import type { NearTokenInstallOutcome } from '../neartoken-install'
import { useEffect, useState } from 'react'
import { fetchCatalog, fetchClientState, setProviderEnabledRequest } from '../api'
import { Button, IconLoadingOutlineRegular, IconPlusOutlineRegular } from '../components/official'
import { probeNearTokenSummary } from '../neartoken'
import { CreateProviderModal } from './CreateProviderModal'
import { ProviderDetail } from './ProviderDetail'
import { ProviderGrid } from './ProviderGrid'
import { ToastHost, useToast } from './toast'

export interface UnifiedProviderSectionProps {
  close: () => void
  t: ClientTranslate
  installNearToken?: () => Promise<NearTokenInstallOutcome>
  setNearTokenEnabled?: (enabled: boolean) => Promise<NearTokenInstallOutcome>
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function PageHeader({ t, onAdd }: { t: ClientTranslate, onAdd?: () => void }): ReactElement {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-[18px] font-medium leading-7 text-[var(--dsw-alias-label-primary)]">{t('settings.title')}</h2>
        <p className="m-0 text-[14px] leading-[22px] text-[var(--dsw-alias-label-tertiary)]">{t('settings.description')}</p>
      </div>
      {onAdd !== undefined && (
        <Button variant="outline" icon={<IconPlusOutlineRegular />} onClick={onAdd}>{t('provider.addTitle')}</Button>
      )}
    </header>
  )
}

function UnifiedProviderSectionBody({ t, installNearToken, setNearTokenEnabled }: UnifiedProviderSectionProps): ReactElement {
  const showToast = useToast()
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null)
  const [data, setData] = useState<ClientStatePayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [nearToken, setNearToken] = useState<NearTokenSummary | undefined>(undefined)

  useEffect(() => {
    let alive = true
    void probeNearTokenSummary().then((summary) => {
      if (alive)
        setNearToken(summary)
    })
    return () => {
      alive = false
    }
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    let alive = true
    setLoading(true)
    setError(null)
    Promise.all([fetchCatalog(controller.signal), fetchClientState(controller.signal)]).then(
      ([nextCatalog, nextData]) => {
        if (!alive)
          return
        setCatalog(nextCatalog)
        setData(nextData)
      },
      (cause: unknown) => {
        if (alive && !controller.signal.aborted) {
          const message = messageOf(cause)
          setError(message)
          showToast(t('error.load', { message }), 'error')
        }
      },
    ).finally(() => {
      if (alive)
        setLoading(false)
    })
    return () => {
      alive = false
      controller.abort()
    }
  }, [reloadKey, showToast, t])

  async function toggleProvider(providerId: string, enabled: boolean): Promise<void> {
    setBusyProviderId(providerId)
    try {
      if (providerId === 'neartoken' && setNearTokenEnabled !== undefined) {
        const outcome = await setNearTokenEnabled(enabled)
        if (outcome.kind === 'failed') {
          showToast(outcome.message, 'error')
          return
        }
      }
      setData(await setProviderEnabledRequest(providerId, enabled))
      if (providerId === 'neartoken')
        setReloadKey(value => value + 1)
    }
    catch (cause) {
      showToast(messageOf(cause), 'error')
    }
    finally {
      setBusyProviderId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex w-full min-w-0 max-w-[720px] flex-col gap-7 py-2 text-[var(--dsw-alias-label-primary)]">
        <PageHeader t={t} />
        <div className="flex items-center gap-2 py-3 text-[13px] leading-5 text-[var(--dsw-alias-label-secondary)]">
          <IconLoadingOutlineRegular size={16} className="animate-spin" />
          {t('status.loading')}
        </div>
      </div>
    )
  }

  if (error !== null || catalog === null || data === null) {
    return (
      <div className="flex w-full min-w-0 max-w-[720px] flex-col gap-7 py-2 text-[var(--dsw-alias-label-primary)]">
        <PageHeader t={t} />
        <div><Button onClick={() => setReloadKey(value => value + 1)}>{t('action.retry')}</Button></div>
      </div>
    )
  }

  return (
    <div className="flex w-full min-w-0 max-w-[720px] flex-col gap-7 py-2 text-[var(--dsw-alias-label-primary)]">
      <PageHeader t={t} onAdd={selectedId === null ? () => setCreateOpen(true) : undefined} />
      {selectedId === null
        ? (
            <ProviderGrid
              catalog={catalog}
              data={data}
              t={t}
              busyProviderId={busyProviderId}
              nearToken={nearToken}
              onSelect={setSelectedId}
              onToggle={(id, enabled) => void toggleProvider(id, enabled)}
            />
          )
        : (
            <ProviderDetail
              key={selectedId}
              providerId={selectedId}
              catalog={catalog}
              data={data}
              t={t}
              onBack={() => setSelectedId(null)}
              onUpdated={(next) => {
                setData(next)
              }}
              onNearTokenSummaryChange={setNearToken}
              installNearToken={installNearToken}
              setNearTokenEnabled={setNearTokenEnabled}
            />
          )}
      {createOpen && (
        <CreateProviderModal
          t={t}
          onCancel={() => setCreateOpen(false)}
          onCreated={(next, providerId) => {
            setData(next)
            setSelectedId(providerId)
            setCreateOpen(false)
          }}
        />
      )}
    </div>
  )
}

export function UnifiedProviderSection(props: UnifiedProviderSectionProps): ReactElement {
  return (
    <ToastHost>
      <UnifiedProviderSectionBody {...props} />
    </ToastHost>
  )
}
