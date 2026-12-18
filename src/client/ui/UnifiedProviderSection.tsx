import type { ReactElement } from 'react'
import type { CatalogPayload, ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useState } from 'react'
import { fetchCatalog, fetchClientState, setProviderEnabledRequest } from '../api'
import { Button, IconLoadingOutlineRegular } from '../components/official'
import { Alert } from './controls'
import { ProviderDetail } from './ProviderDetail'
import { ProviderGrid } from './ProviderGrid'

export interface UnifiedProviderSectionProps {
  close: () => void
  t: ClientTranslate
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function PageHeader({ t }: { t: ClientTranslate }): ReactElement {
  return (
    <header className="flex flex-col gap-1">
      <h2 className="m-0 text-[18px] font-medium leading-7 text-[var(--dsw-alias-label-primary)]">{t('settings.title')}</h2>
      <p className="m-0 text-[14px] leading-[22px] text-[var(--dsw-alias-label-tertiary)]">{t('settings.description')}</p>
    </header>
  )
}

export function UnifiedProviderSection({ t }: UnifiedProviderSectionProps): ReactElement {
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null)
  const [data, setData] = useState<ClientStatePayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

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
        if (alive && !controller.signal.aborted)
          setError(messageOf(cause))
      },
    ).finally(() => {
      if (alive)
        setLoading(false)
    })
    return () => {
      alive = false
      controller.abort()
    }
  }, [reloadKey])

  async function toggleProvider(providerId: string, enabled: boolean): Promise<void> {
    setBusyProviderId(providerId)
    setActionError(null)
    try {
      setData(await setProviderEnabledRequest(providerId, enabled))
    }
    catch (cause) {
      setActionError(messageOf(cause))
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
        <Alert>{t('error.load', { message: error ?? t('status.loading') })}</Alert>
        <div><Button onClick={() => setReloadKey(value => value + 1)}>{t('action.retry')}</Button></div>
      </div>
    )
  }

  return (
    <div className="flex w-full min-w-0 max-w-[720px] flex-col gap-7 py-2 text-[var(--dsw-alias-label-primary)]">
      <PageHeader t={t} />
      {actionError !== null && <Alert>{actionError}</Alert>}
      {selectedId === null
        ? (
            <ProviderGrid
              catalog={catalog}
              data={data}
              t={t}
              busyProviderId={busyProviderId}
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
                setActionError(null)
              }}
            />
          )}
    </div>
  )
}
