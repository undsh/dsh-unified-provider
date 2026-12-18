import type { ReactElement } from 'react'
import type { CatalogModel, ProviderState } from '../../types/provider'
import type { ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useMemo, useState } from 'react'
import { deleteModelRequest, saveModelRequest, setModelEnabledRequest } from '../api'
import { isModelEnabled } from '../data'
import { Alert, Button, CountBadge, cx, PlusIcon, SearchIcon, SelectInput, Switch, TextInput } from './controls'

const MODEL_TAB_KEYS = ['all', 'chat', 'image', 'video', 'embedding', 'asr', 'tts', 'text2music', 'decision'] as const
const TAB_LABELS: Record<string, Parameters<ClientTranslate>[0]> = {
  all: 'lobe.providerModels.tabs.all',
  chat: 'lobe.providerModels.tabs.chat',
  image: 'lobe.providerModels.tabs.image',
  video: 'lobe.providerModels.tabs.video',
  embedding: 'lobe.providerModels.tabs.embedding',
  asr: 'lobe.providerModels.tabs.asr',
  tts: 'lobe.providerModels.tabs.tts',
  text2music: 'lobe.providerModels.tabs.text2music',
  decision: 'lobe.providerModels.tabs.decision',
}
const EDITABLE_TYPES = ['chat', 'image', 'video', 'embedding', 'asr', 'tts', 'text2music', 'realtime', 'decision'] as const

const typeNameKeys: Record<string, Parameters<ClientTranslate>[0]> = {
  chat: 'provider.modelType.chat',
  image: 'provider.modelType.image',
  video: 'provider.modelType.video',
  embedding: 'provider.modelType.embedding',
  asr: 'provider.modelType.asr',
  tts: 'provider.modelType.tts',
  text2music: 'provider.modelType.text2music',
  realtime: 'provider.modelType.realtime',
  decision: 'provider.modelType.decision',
}

function typeLabel(t: ClientTranslate, type: string): string {
  return t(typeNameKeys[type] ?? 'provider.configFallback')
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

function abilityList(t: ClientTranslate, model: CatalogModel): string[] {
  const abilities = model.abilities ?? {}
  const labels: string[] = []
  if (abilities.vision === true)
    labels.push(t('provider.modelVision'))
  if (abilities.reasoning === true)
    labels.push(t('provider.modelReasoning'))
  if (abilities.functionCall === true)
    labels.push(t('provider.modelFunctionCall'))
  if (abilities.imageOutput === true)
    labels.push(t('provider.modelType.image'))
  if (abilities.audio === true)
    labels.push(t('provider.modelType.asr'))
  return labels
}

interface ModelEditorProps {
  providerId: string
  model: CatalogModel | undefined
  builtin: boolean
  t: ClientTranslate
  onCancel: () => void
  onSaved: (payload: ClientStatePayload) => void
  onDeleted: (payload: ClientStatePayload) => void
}

function ModelEditor({ providerId, model, builtin, t, onCancel, onSaved, onDeleted }: ModelEditorProps): ReactElement {
  const [id, setId] = useState(model?.id ?? '')
  const [displayName, setDisplayName] = useState(model?.displayName ?? '')
  const [type, setType] = useState(model?.type ?? 'chat')
  const [context, setContext] = useState(model?.contextWindowTokens === undefined ? '' : String(model.contextWindowTokens))
  const [maxOutput, setMaxOutput] = useState(model?.maxOutput === undefined ? '' : String(model.maxOutput))
  const [abilities, setAbilities] = useState<Record<string, boolean>>({
    vision: model?.abilities?.vision === true,
    reasoning: model?.abilities?.reasoning === true,
    functionCall: model?.abilities?.functionCall === true,
    search: model?.abilities?.search === true,
    imageOutput: model?.abilities?.imageOutput === true,
    video: model?.abilities?.video === true,
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const create = model === undefined

  function updateAbility(key: string, value: boolean): void {
    setAbilities(previous => ({ ...previous, [key]: value }))
  }

  async function save(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const patch: Record<string, unknown> = {
        displayName: displayName.trim() || id.trim(),
        type,
        abilities,
        ...(context.trim() === '' ? { contextWindowTokens: null } : { contextWindowTokens: Number(context) }),
        ...(maxOutput.trim() === '' ? { maxOutput: null } : { maxOutput: Number(maxOutput) }),
      }
      if (Number.isNaN(patch.contextWindowTokens) || (typeof patch.contextWindowTokens === 'number' && patch.contextWindowTokens <= 0))
        throw new Error(t('provider.modelContext'))
      if (Number.isNaN(patch.maxOutput) || (typeof patch.maxOutput === 'number' && patch.maxOutput <= 0))
        throw new Error(t('provider.modelMaxOutput'))
      onSaved(await saveModelRequest(providerId, id.trim(), create, patch))
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
    finally {
      setBusy(false)
    }
  }

  async function remove(): Promise<void> {
    if (model === undefined)
      return
    setBusy(true)
    setError(null)
    try {
      onDeleted(await deleteModelRequest(model.providerId, model.id))
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
    finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-[var(--dsw-alias-bg-mask-1)] p-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="up-model-dialog-title"
        className="flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-[var(--dsw-alias-border-l2)] bg-[var(--dsw-alias-bg-layer-2)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--dsw-alias-border-l4)] px-5 py-4">
          <h2 id="up-model-dialog-title" className="text-[15px] font-semibold text-[var(--dsw-alias-label-primary)]">
            {create ? t('provider.createCustom') : t('provider.modelEditTitle')}
          </h2>
          <button type="button" onClick={onCancel} aria-label={t('action.close')} className="text-[18px] leading-none text-[var(--dsw-alias-label-secondary)]">×</button>
        </div>
        <div className="grid gap-4 overflow-y-auto px-5 py-4">
          {error !== null && <Alert>{error}</Alert>}
          <label className="grid gap-1.5 text-[12px] text-[var(--dsw-alias-label-secondary)]">
            {t('provider.modelId')}
            <TextInput value={id} onChange={event => setId(event.target.value)} disabled={!create || busy} placeholder="gpt-4o" />
          </label>
          <label className="grid gap-1.5 text-[12px] text-[var(--dsw-alias-label-secondary)]">
            {t('provider.modelName')}
            <TextInput value={displayName} onChange={event => setDisplayName(event.target.value)} disabled={busy} />
          </label>
          <label className="grid gap-1.5 text-[12px] text-[var(--dsw-alias-label-secondary)]">
            {t('provider.modelType')}
            <SelectInput value={type} onChange={event => setType(event.target.value)} disabled={busy}>
              {EDITABLE_TYPES.map(value => <option key={value} value={value}>{typeLabel(t, value)}</option>)}
            </SelectInput>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 text-[12px] text-[var(--dsw-alias-label-secondary)]">
              {t('provider.modelContext')}
              <TextInput inputMode="numeric" value={context} onChange={event => setContext(event.target.value)} disabled={busy} placeholder="128000" />
            </label>
            <label className="grid gap-1.5 text-[12px] text-[var(--dsw-alias-label-secondary)]">
              {t('provider.modelMaxOutput')}
              <TextInput inputMode="numeric" value={maxOutput} onChange={event => setMaxOutput(event.target.value)} disabled={busy} placeholder="8192" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {([
              ['vision', t('provider.modelVisionLabel')],
              ['reasoning', t('provider.modelReasoningLabel')],
              ['functionCall', t('provider.modelFunctionCallLabel')],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-[13px] text-[var(--dsw-alias-label-primary)]">
                <input type="checkbox" checked={abilities[key] === true} onChange={event => updateAbility(key, event.target.checked)} disabled={busy} />
                {label}
              </label>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-[var(--dsw-alias-border-l4)] px-5 py-3">
          {!builtin && !create && (confirmDelete
            ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] text-[var(--dsw-alias-state-error-primary)]">{t('provider.deleteModelConfirm', { name: model?.displayName || model?.id || '' })}</span>
                  <Button variant="danger" disabled={busy} onClick={() => void remove()}>{t('action.delete')}</Button>
                  <Button variant="ghost" disabled={busy} onClick={() => setConfirmDelete(false)}>{t('action.cancel')}</Button>
                </div>
              )
            : <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)}>{t('action.delete')}</Button>)}
          <span className="flex-1" />
          <Button variant="ghost" disabled={busy} onClick={onCancel}>{t('action.cancel')}</Button>
          <Button variant="primary" disabled={busy || (create && id.trim().length === 0)} onClick={() => void save()}>
            {busy ? t('status.saving') : t('action.save')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export interface ModelListProps {
  providerId: string
  providerState: ProviderState | undefined
  models: CatalogModel[]
  catalogModelIds: ReadonlySet<string>
  t: ClientTranslate
  onUpdated: (payload: ClientStatePayload) => void
}

export function ModelList({ providerId, providerState, models, catalogModelIds, t, onUpdated }: ModelListProps): ReactElement {
  const [tab, setTab] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ model?: CatalogModel, id: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyModel, setBusyModel] = useState<string | null>(null)
  const [showAllDisabled, setShowAllDisabled] = useState(false)

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: models.length }
    for (const model of models)
      result[String(model.type)] = (result[String(model.type)] ?? 0) + 1
    return result
  }, [models])

  const tabs = MODEL_TAB_KEYS.filter(key => key === 'all' || (counts[key] ?? 0) > 0)
  useEffect(() => {
    if (!tabs.includes(tab as typeof tabs[number]))
      setTab('all')
  }, [tabs, tab])

  const trimmedQuery = query.trim().toLowerCase()
  const searching = trimmedQuery.length > 0
  const filtered = useMemo(() => {
    if (searching)
      return models.filter(model => model.id.toLowerCase().includes(trimmedQuery) || model.displayName.toLowerCase().includes(trimmedQuery))
    if (tab === 'all')
      return models
    return models.filter(model => model.type === tab)
  }, [models, searching, tab, trimmedQuery])

  const enabledModels = searching ? filtered.filter(model => isModelEnabled(providerState, model)) : []
  const disabledModels = searching ? filtered.filter(model => !isModelEnabled(providerState, model)) : []
  const enabledInTab = filtered.filter(model => isModelEnabled(providerState, model))
  const disabledInTab = filtered.filter(model => !isModelEnabled(providerState, model))
  const visibleDisabled = showAllDisabled ? disabledInTab : disabledInTab.slice(0, 30)

  async function toggle(model: CatalogModel, enabled: boolean): Promise<void> {
    setBusyModel(model.id)
    setError(null)
    try {
      onUpdated(await setModelEnabledRequest(providerId, model.id, enabled))
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
    finally {
      setBusyModel(null)
    }
  }

  function closeEditor(): void {
    setEditing(null)
  }

  function row(model: CatalogModel): ReactElement {
    const enabled = isModelEnabled(providerState, model)
    const capabilities = abilityList(t, model)
    const context = formatTokens(model.contextWindowTokens)
    return (
      <div key={model.id} className="group flex items-center gap-3 border-t border-[var(--dsw-alias-border-l4)] px-1 py-3 first:border-t-0">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="truncate text-[13px] font-medium leading-5 text-[var(--dsw-alias-label-primary)]">{model.displayName || model.id}</span>
            <code className="max-w-full truncate rounded-md bg-[var(--dsw-alias-bg-layer-2)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--dsw-alias-label-secondary)]">{model.id}</code>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] leading-4 text-[var(--dsw-alias-label-tertiary)]">
            <span>{typeLabel(t, String(model.type))}</span>
            {context !== null && (
              <span>
                ·
                {context}
              </span>
            )}
            {capabilities.map(capability => (
              <span key={capability} className="rounded bg-[var(--dsw-alias-bg-layer-2)] px-1.5 py-0.5 text-[var(--dsw-alias-label-secondary)]">{capability}</span>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="shrink-0 text-[12px] text-[var(--dsw-alias-label-secondary)] hover:text-[var(--dsw-alias-label-primary)] disabled:opacity-40"
          disabled={busyModel === model.id}
          onClick={() => setEditing({ model, id: model.id })}
        >
          {t('action.edit')}
        </button>
        <Switch
          checked={enabled}
          disabled={busyModel !== null}
          onChange={checked => void toggle(model, checked)}
          label={model.displayName || model.id}
        />
      </div>
    )
  }

  const enabledHeading = t('provider.modelEnabled')
  const disabledHeading = t('provider.modelDisabled')
  const isAllDisabled = filtered.length > 0 && enabledInTab.length === 0

  return (
    <section className="grid gap-3">
      {error !== null && <Alert>{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-[16px] font-semibold text-[var(--dsw-alias-label-primary)]">{t('provider.models')}</h3>
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-2.5 text-[var(--dsw-alias-label-tertiary)]"><SearchIcon /></span>
          <TextInput value={query} onChange={event => setQuery(event.target.value)} placeholder={t('provider.searchModels')} className="h-8 w-[190px] pl-8" />
        </div>
        <Button variant="outline" onClick={() => setEditing({ id: '' })}>
          <PlusIcon />
          {t('provider.addModel')}
        </Button>
      </div>

      {!searching && (
        <div role="tablist" aria-label={t('provider.models')} className="flex flex-wrap gap-x-4 border-b border-[var(--dsw-alias-border-l2)]">
          {tabs.map((key) => {
            const active = tab === key
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cx('relative -mb-px flex items-center gap-1 border-b-2 px-0.5 pb-2 text-[13px] transition-colors', active ? 'border-[var(--dsw-alias-brand-primary)] font-medium text-[var(--dsw-alias-label-primary)]' : 'border-transparent text-[var(--dsw-alias-label-secondary)] hover:text-[var(--dsw-alias-label-primary)]')}
              >
                {t(TAB_LABELS[key]!)}
                <span className="text-[11px] tabular-nums text-[var(--dsw-alias-label-tertiary)]">{counts[key] ?? 0}</span>
              </button>
            )
          })}
        </div>
      )}

      <div>
        {searching && (
          <>
            <div className="pb-1 pt-2 text-[12px] text-[var(--dsw-alias-label-secondary)]">
              {filtered.length}
              {' '}
              ·
              {' '}
              {t('provider.searchModels')}
            </div>
            {filtered.length === 0
              ? <p className="py-8 text-center text-[12px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.modelEmpty')}</p>
              : (
                  <>
                    {enabledModels.length > 0 && enabledModels.map(row)}
                    {disabledModels.length > 0 && disabledModels.map(row)}
                  </>
                )}
          </>
        )}
        {!searching && (
          <>
            {enabledInTab.length > 0 && (
              <section>
                <h4 className="flex items-center gap-2 py-2 text-[12px] font-medium text-[var(--dsw-alias-label-secondary)]">
                  {enabledHeading}
                  <CountBadge count={enabledInTab.length} />
                </h4>
                {enabledInTab.map(row)}
              </section>
            )}
            {isAllDisabled && (
              <p className="py-3 text-[12px] text-[var(--dsw-alias-label-tertiary)]">{t('lobe.providerModels.list.enabledEmpty')}</p>
            )}
            {disabledInTab.length > 0 && (
              <section>
                <h4 className="flex items-center gap-2 py-2 text-[12px] font-medium text-[var(--dsw-alias-label-secondary)]">
                  {disabledHeading}
                  <CountBadge count={disabledInTab.length} />
                </h4>
                {visibleDisabled.map(row)}
                {!showAllDisabled && disabledInTab.length > 30 && (
                  <div className="pt-2 text-center">
                    <Button variant="ghost" onClick={() => setShowAllDisabled(true)}>{t('lobe.providerModels.list.disabledActions.showMore')}</Button>
                  </div>
                )}
              </section>
            )}
            {filtered.length === 0 && (
              <p className="py-8 text-center text-[12px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.modelEmpty')}</p>
            )}
          </>
        )}
      </div>

      {editing !== null && (
        <ModelEditor
          providerId={providerId}
          model={editing.model}
          builtin={editing.model !== undefined && catalogModelIds.has(editing.id)}
          t={t}
          onCancel={closeEditor}
          onSaved={(next) => {
            onUpdated(next)
            closeEditor()
          }}
          onDeleted={(next) => {
            onUpdated(next)
            closeEditor()
          }}
        />
      )}
    </section>
  )
}
