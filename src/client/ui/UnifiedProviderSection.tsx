import type { ReactElement } from 'react'
import type { CatalogPayload, ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useState } from 'react'
import { fetchCatalog, fetchClientState, setProviderEnabledRequest } from '../api'
import { Alert, Button, Spinner } from './controls'
import { ProviderDetail } from './ProviderDetail'
import { ProviderGrid } from './ProviderGrid'

export interface UnifiedProviderSectionProps {
  close: () => void
  t: ClientTranslate
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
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

  const header = (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-1">
        <h2 className="text-[22px] font-semibold leading-8 tracking-[-0.01em] text-[var(--dsw-alias-label-primary)]">{t('settings.title')}</h2>
        <p className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">{t('settings.description')}</p>
      </div>
    </header>
  )

  if (loading) {
    return (
      <div className="grid gap-5">
        {header}
        <div className="flex items-center gap-2 py-10 text-[13px] text-[var(--dsw-alias-label-secondary)]">
          <Spinner />
          {t('status.loading')}
        </div>
      </div>
    )
  }

  if (error !== null || catalog === null || data === null) {
    return (
      <div className="grid gap-5">
        {header}
        <Alert>{t('error.load', { message: error ?? t('status.loading') })}</Alert>
        <div><Button onClick={() => setReloadKey(value => value + 1)}>{t('action.retry')}</Button></div>
      </div>
    )
  }

  return (
    <div className="grid gap-5">
      {header}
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
