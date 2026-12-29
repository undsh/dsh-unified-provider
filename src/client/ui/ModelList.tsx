import type { ReactElement } from 'react'
import type { CatalogModel, ProviderState } from '../../types/provider'
import type { ClientStatePayload } from '../api'
import type { ClientTranslate } from '../locales'
import { useEffect, useMemo, useState } from 'react'
import { SHOW_EXTEND_PARAMS, SHOW_MODEL_CONTEXT_WINDOW_FIELD, SHOW_MODEL_MAX_OUTPUT_FIELD, SHOW_MODEL_TYPE_SELECTOR } from '../../config/constants'
import { clearRemoteModelsRequest, deleteModelRequest, fetchProviderModelsRequest, resetModelsRequest, saveModelRequest, setModelEnabledRequest } from '../api'
import {
  Button,
  Checkbox,
  IconEditOutlineRegular,
  IconEllipsisOutlineRegular,
  IconLoadingOutlineRegular,
  IconPlusOutlineRegular,
  IconRefreshOutlineRegular,
  IconSearchOutlineRegular,
  Input,
  Menu,
  Modal,
  Pill,
  Switch,
  Tag,
} from '../components/official'
import { isModelEnabled } from '../data'
import { ExtendParamsSelect } from './ExtendParamsSelect'
import { ModelAbilityIcons } from './ModelAbilityIcons'
import { ModelLogo } from './ModelLogo'
import { SelectMenu } from './SelectMenu'
import { useToast } from './toast'

const MODEL_TAB_KEYS = ['all', 'chat', 'image', 'video', 'embedding', 'asr', 'tts', 'text2music', 'realtime', 'decision'] as const
const TAB_LABELS: Record<string, Parameters<ClientTranslate>[0]> = {
  all: 'lobe.providerModels.tabs.all',
  chat: 'lobe.providerModels.tabs.chat',
  image: 'lobe.providerModels.tabs.image',
  video: 'lobe.providerModels.tabs.video',
  embedding: 'lobe.providerModels.tabs.embedding',
  asr: 'lobe.providerModels.tabs.asr',
  tts: 'lobe.providerModels.tabs.tts',
  text2music: 'lobe.providerModels.tabs.text2music',
  realtime: 'provider.modelType.realtime',
  decision: 'lobe.providerModels.tabs.decision',
}
const EDITABLE_TYPES = ['chat', 'image', 'video', 'embedding', 'asr', 'tts', 'text2music', 'realtime', 'decision'] as const
const REASONING_LEVELS = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const

function initialReasoningLevels(model: CatalogModel | undefined): Record<string, boolean> {
  const stored = model?.reasoningEfforts
  if (stored !== null && typeof stored === 'object' && !Array.isArray(stored)) {
    const selected: Record<string, boolean> = {}
    for (const level of REASONING_LEVELS) {
      if (level in stored)
        selected[level] = true
    }
    return selected
  }
  if (stored === false || model?.abilities?.reasoning === false)
    return {}
  return { off: true, low: true, medium: true, high: true }
}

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

function Field({ label, children }: { label: string, children: ReactElement }): ReactElement {
  return (
    <label className="flex flex-col gap-1.5 text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
      {label}
      {children}
    </label>
  )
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
  const [abilities, setAbilities] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    for (const [key, value] of Object.entries(model?.abilities ?? {})) {
      if (typeof value === 'boolean')
        initial[key] = value
    }
    return initial
  })
  const [reasoningLevels, setReasoningLevels] = useState<Record<string, boolean>>(() => initialReasoningLevels(model))
  const [extendParams, setExtendParams] = useState<string[]>(() => {
    const raw = model?.settings?.extendParams
    return Array.isArray(raw) ? raw.filter((value): value is string => typeof value === 'string') : []
  })
  const showToast = useToast()
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const create = model === undefined

  function updateAbility(key: string, value: boolean): void {
    setAbilities(previous => ({ ...previous, [key]: value }))
    if (key === 'reasoning' && value && Object.values(reasoningLevels).every(selected => !selected))
      setReasoningLevels({ off: true, low: true, medium: true, high: true })
  }

  async function save(): Promise<void> {
    setBusy(true)
    try {
      let reasoningEffortsPatch: Record<string, string | null> | false | undefined
      if (abilities.reasoning === true) {
        const efforts: Record<string, string | null> = {}
        for (const level of REASONING_LEVELS) {
          if (reasoningLevels[level] === true)
            efforts[level] = level === 'off' ? null : level
        }
        if (Object.keys(efforts).every(level => level === 'off'))
          throw new Error(t('provider.reasoningLevelsRequired'))
        reasoningEffortsPatch = efforts
      }
      else if (abilities.reasoning === false) {
        reasoningEffortsPatch = false
      }
      const patch: Record<string, unknown> = {
        displayName: displayName.trim() || id.trim(),
        type,
        abilities,
        settings: { ...(model?.settings ?? {}), extendParams },
        ...(context.trim() === '' ? { contextWindowTokens: null } : { contextWindowTokens: Number(context) }),
        ...(maxOutput.trim() === '' ? { maxOutput: null } : { maxOutput: Number(maxOutput) }),
        ...(reasoningEffortsPatch === undefined ? {} : { reasoningEfforts: reasoningEffortsPatch }),
      }
      if (Number.isNaN(patch.contextWindowTokens) || (typeof patch.contextWindowTokens === 'number' && patch.contextWindowTokens <= 0))
        throw new Error(t('provider.modelContext'))
      if (Number.isNaN(patch.maxOutput) || (typeof patch.maxOutput === 'number' && patch.maxOutput <= 0))
        throw new Error(t('provider.modelMaxOutput'))
      onSaved(await saveModelRequest(providerId, id.trim(), create, patch))
    }
    catch (cause) {
      showToast(cause instanceof Error ? cause.message : String(cause), 'error')
    }
    finally {
      setBusy(false)
    }
  }

  async function remove(): Promise<void> {
    if (model === undefined)
      return
    setBusy(true)
    try {
      onDeleted(await deleteModelRequest(providerId, model.id))
    }
    catch (cause) {
      showToast(cause instanceof Error ? cause.message : String(cause), 'error')
    }
    finally {
      setBusy(false)
    }
  }

  const footer = confirmDelete
    ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto text-[12px] leading-[18px] text-[var(--dsw-alias-state-error-primary)]">
            {t('provider.deleteModelConfirm', { name: model?.displayName || model?.id || '' })}
          </span>
          <Button variant="ghost" disabled={busy} onClick={() => setConfirmDelete(false)}>{t('action.cancel')}</Button>
          <Button variant="primary" disabled={busy} onClick={() => void remove()}>{t('action.delete')}</Button>
        </div>
      )
    : (
        <>
          {!builtin && !create && (
            <Button variant="ghost" className="text-[var(--dsw-alias-state-error-primary)]" disabled={busy} onClick={() => setConfirmDelete(true)}>
              {t('action.delete')}
            </Button>
          )}
          <span className="flex-1" />
          <Button variant="ghost" disabled={busy} onClick={onCancel}>{t('action.cancel')}</Button>
          <Button variant="primary" disabled={busy || (create && id.trim().length === 0)} onClick={() => void save()}>
            {busy ? t('status.saving') : t('action.save')}
          </Button>
        </>
      )

  return (
    <Modal
      open
      onClose={onCancel}
      title={create ? t('provider.createCustom') : t('provider.modelEditTitle')}
      closeLabel={t('action.close')}
      className="w-[min(560px,100%)]!"
      footer={footer}
    >
      <div className="flex flex-col gap-3.5">
        <Field label={t('provider.modelId')}>
          <Input value={id} onChange={event => setId(event.target.value)} disabled={!create || busy} placeholder="gpt-4o" />
        </Field>
        <Field label={t('provider.modelName')}>
          <Input value={displayName} onChange={event => setDisplayName(event.target.value)} disabled={busy} />
        </Field>
        {SHOW_MODEL_TYPE_SELECTOR && (
          <Field label={t('provider.modelType')}>
            <SelectMenu
              value={type}
              options={EDITABLE_TYPES.map(value => ({ value, label: typeLabel(t, value) }))}
              onChange={setType}
              ariaLabel={t('provider.modelType')}
              disabled={busy}
              className="w-full"
            />
          </Field>
        )}
        {(SHOW_MODEL_CONTEXT_WINDOW_FIELD || SHOW_MODEL_MAX_OUTPUT_FIELD) && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-3">
            {SHOW_MODEL_CONTEXT_WINDOW_FIELD && (
              <Field label={t('provider.modelContext')}>
                <Input inputMode="numeric" value={context} onChange={event => setContext(event.target.value)} disabled={busy} placeholder="128000" />
              </Field>
            )}
            {SHOW_MODEL_MAX_OUTPUT_FIELD && (
              <Field label={t('provider.modelMaxOutput')}>
                <Input inputMode="numeric" value={maxOutput} onChange={event => setMaxOutput(event.target.value)} disabled={busy} placeholder="8192" />
              </Field>
            )}
          </div>
        )}
        {SHOW_EXTEND_PARAMS && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
              {t('lobe.providerModels.item.modelConfig.extendParams.title')}
            </span>
            <ExtendParamsSelect value={extendParams} onChange={setExtendParams} t={t} disabled={busy} />
            <span className="text-[12px] font-normal leading-[18px] text-[var(--dsw-alias-label-tertiary)]">
              {t('lobe.providerModels.item.modelConfig.extendParams.extra')}
            </span>
          </div>
        )}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-x-4 gap-y-2">
          {([
            ['functionCall', 'provider.modelFunctionCallLabel'],
            ['vision', 'provider.modelVisionLabel'],
            ['reasoning', 'provider.modelReasoningLabel'],
            ['search', 'provider.ability.search'],
            ['imageOutput', 'provider.ability.imageOutput'],
            ['video', 'provider.ability.video'],
            ['audio', 'provider.ability.audio'],
            ['files', 'provider.ability.file'],
          ] as const).map(([key, labelKey]) => (
            <Checkbox
              key={key}
              checked={abilities[key] === true}
              onChange={checked => updateAbility(key, checked)}
              disabled={busy}
              label={t(labelKey)}
            />
          ))}
        </div>
        {abilities.reasoning === true && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
              {t('lobe.providerModels.item.modelConfig.reasoningEffort.title')}
            </span>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(100px,1fr))] gap-x-4 gap-y-2">
              {REASONING_LEVELS.map(level => (
                <Checkbox
                  key={level}
                  checked={reasoningLevels[level] === true}
                  onChange={checked => setReasoningLevels(previous => ({ ...previous, [level]: checked }))}
                  disabled={busy}
                  label={t(`provider.reasoningLevel.${level}` as Parameters<ClientTranslate>[0])}
                />
              ))}
            </div>
            <span className="text-[12px] font-normal leading-[18px] text-[var(--dsw-alias-label-tertiary)]">
              {t('lobe.providerModels.item.modelConfig.reasoningEffort.extra')}
            </span>
          </div>
        )}
      </div>
    </Modal>
  )
}

export interface ModelListProps {
  providerId: string
  providerState: ProviderState | undefined
  models: CatalogModel[]
  catalogModelIds: ReadonlySet<string>
  canFetchModels: boolean
  t: ClientTranslate
  onUpdated: (payload: ClientStatePayload) => void
}

export function ModelList({ providerId, providerState, models, catalogModelIds, canFetchModels, t, onUpdated }: ModelListProps): ReactElement {
  const showToast = useToast()
  const [tab, setTab] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ model?: CatalogModel, id: string } | null>(null)
  const [busyModel, setBusyModel] = useState<string | null>(null)
  const [showAllDisabled, setShowAllDisabled] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null)
  const [actionBusy, setActionBusy] = useState(false)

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
    try {
      onUpdated(await setModelEnabledRequest(providerId, model.id, enabled))
    }
    catch (cause) {
      showToast(cause instanceof Error ? cause.message : String(cause), 'error')
    }
    finally {
      setBusyModel(null)
    }
  }

  function closeEditor(): void {
    setEditing(null)
  }

  async function runModelAction(action: 'reset' | 'clear'): Promise<void> {
    setActionBusy(true)
    try {
      onUpdated(action === 'reset' ? await resetModelsRequest(providerId) : await clearRemoteModelsRequest(providerId))
      setConfirmAction(null)
    }
    catch (cause) {
      showToast(t('provider.modelActionFail', { message: cause instanceof Error ? cause.message : String(cause) }), 'error')
    }
    finally {
      setActionBusy(false)
    }
  }

  async function fetchModels(): Promise<void> {
    setFetching(true)
    try {
      const next = await fetchProviderModelsRequest(providerId)
      onUpdated(next)
      showToast(next.added > 0 ? t('provider.fetchModelsDone', { count: next.added }) : t('provider.fetchModelsEmpty'), next.added > 0 ? 'success' : 'info')
    }
    catch (cause) {
      showToast(t('provider.fetchModelsFail', { message: cause instanceof Error ? cause.message : String(cause) }), 'error')
    }
    finally {
      setFetching(false)
    }
  }

  function row(model: CatalogModel): ReactElement {
    const enabled = isModelEnabled(providerState, model)
    const context = formatTokens(model.contextWindowTokens)
    return (
      <div key={model.id} className="flex items-center gap-3 rounded-[var(--dsw-radius-lg)] border-[0.5px] border-[var(--dsw-alias-border-l4)] py-1.5 pl-3 pr-3">
        <ModelLogo modelId={model.id} providerId={providerId} size={20} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="truncate text-[13px] font-medium leading-5 text-[var(--dsw-alias-label-primary)]">{model.displayName || model.id}</span>
            <code className="max-w-full truncate rounded-[var(--dsw-radius-xs)] bg-[var(--dsw-alias-bg-layer-2)] px-1.5 py-0.5 font-mono text-[11px] leading-4 text-[var(--dsw-alias-label-secondary)]">{model.id}</code>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] leading-4 text-[var(--dsw-alias-label-tertiary)]">
            <span>{typeLabel(t, String(model.type))}</span>
            {context !== null && (
              <span>
                ·
                {context}
              </span>
            )}
            <ModelAbilityIcons abilities={model.abilities} t={t} />
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<IconEditOutlineRegular />}
          aria-label={t('action.edit')}
          title={t('action.edit')}
          disabled={busyModel === model.id}
          onClick={() => setEditing({ model, id: model.id })}
        />
        <Switch
          checked={enabled}
          disabled={busyModel !== null}
          onChange={checked => void toggle(model, checked)}
          label={`${model.displayName || model.id}`}
        />
      </div>
    )
  }

  const hasRemoteModels = models.some(model => model.source === 'remote')
  const menuItems = [
    ...(hasRemoteModels ? [{ id: 'clear', label: t('lobe.providerModels.list.fetcher.clear') }] : []),
    { id: 'reset', label: t('lobe.providerModels.list.resetAll.title'), danger: true },
  ]

  const enabledHeading = t('provider.modelEnabled')
  const disabledHeading = t('provider.modelDisabled')
  const isAllDisabled = filtered.length > 0 && enabledInTab.length === 0

  return (
    <section className="flex flex-col gap-3">
      {confirmAction !== null && (
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border-[0.5px] border-[var(--dsw-alias-border-l2)] px-3 py-2">
          <span className="mr-auto text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
            {confirmAction === 'reset' ? t('lobe.providerModels.list.resetAll.conform') : t('provider.clearRemoteConfirm')}
          </span>
          <Button variant="ghost" size="sm" disabled={actionBusy} onClick={() => void runModelAction(confirmAction)}>
            {t('action.done')}
          </Button>
          <Button variant="ghost" size="sm" disabled={actionBusy} onClick={() => setConfirmAction(null)}>
            {t('action.cancel')}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="my-0 mr-auto text-[14px] font-medium leading-[22px] text-[var(--dsw-alias-label-primary)]">{t('provider.models')}</h3>
        <Input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={t('provider.searchModels')}
          icon={<IconSearchOutlineRegular />}
          className="w-[190px]"
        />
        {canFetchModels && (
          <Button
            variant="outline"
            size="sm"
            icon={fetching ? <IconLoadingOutlineRegular className="animate-spin" /> : <IconRefreshOutlineRegular />}
            disabled={fetching}
            aria-busy={fetching}
            onClick={() => void fetchModels()}
          >
            {t('provider.fetchModels')}
          </Button>
        )}
        <Button variant="outline" size="sm" icon={<IconPlusOutlineRegular />} onClick={() => setEditing({ id: '' })}>{t('provider.addModel')}</Button>
        <Menu
          open={moreOpen}
          items={menuItems}
          onSelect={(id) => {
            setMoreOpen(false)
            setConfirmAction(id as 'reset' | 'clear')
          }}
          onClose={() => setMoreOpen(false)}
          portal
          side="bottom"
          anchor={(
            <Button
              variant="ghost"
              size="sm"
              icon={<IconEllipsisOutlineRegular />}
              aria-label={t('provider.modelActions')}
              title={t('provider.modelActions')}
              disabled={actionBusy}
              onClick={() => setMoreOpen(open => !open)}
            />
          )}
        />
      </div>

      {!searching && (
        <div role="tablist" aria-label={t('provider.models')} className="flex flex-wrap gap-1.5">
          {tabs.map((key) => {
            const active = tab === key
            return (
              <Pill key={key} active={active} aria-pressed={active} onClick={() => setTab(key)}>
                {t(TAB_LABELS[key]!)}
                <span className="text-[11px] tabular-nums opacity-70">{counts[key] ?? 0}</span>
              </Pill>
            )
          })}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {searching && (
          <>
            <div className="text-[12px] leading-[18px] text-[var(--dsw-alias-label-secondary)]">
              {filtered.length}
              {' '}
              ·
              {' '}
              {t('provider.searchModels')}
            </div>
            {filtered.length === 0
              ? <p className="m-0 rounded-[var(--dsw-radius-lg)] border border-dashed border-[var(--dsw-alias-border-l3)] p-3 text-center text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.modelEmpty')}</p>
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
              <section className="flex flex-col gap-2">
                <h4 className="m-0 flex items-center gap-2 text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
                  {enabledHeading}
                  <Tag tone="neutral">{enabledInTab.length}</Tag>
                </h4>
                {enabledInTab.map(row)}
              </section>
            )}
            {isAllDisabled && (
              <p className="m-0 rounded-[var(--dsw-radius-lg)] border border-dashed border-[var(--dsw-alias-border-l3)] p-3 text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('lobe.providerModels.list.enabledEmpty')}</p>
            )}
            {disabledInTab.length > 0 && (
              <section className="flex flex-col gap-2">
                <h4 className="m-0 flex items-center gap-2 text-[12px] font-medium leading-[18px] text-[var(--dsw-alias-label-secondary)]">
                  {disabledHeading}
                  <Tag tone="neutral">{disabledInTab.length}</Tag>
                </h4>
                {visibleDisabled.map(row)}
                {!showAllDisabled && disabledInTab.length > 30 && (
                  <div className="pt-1 text-center">
                    <Button variant="ghost" size="sm" onClick={() => setShowAllDisabled(true)}>{t('lobe.providerModels.list.disabledActions.showMore')}</Button>
                  </div>
                )}
              </section>
            )}
            {filtered.length === 0 && (
              <p className="m-0 rounded-[var(--dsw-radius-lg)] border border-dashed border-[var(--dsw-alias-border-l3)] p-3 text-center text-[12px] leading-[18px] text-[var(--dsw-alias-label-tertiary)]">{t('provider.modelEmpty')}</p>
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
