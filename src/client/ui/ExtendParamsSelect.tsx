import type { ReactElement } from 'react'
import type { ClientLocaleKey, ClientTranslate } from '../locales'
import { useState } from 'react'
import { IconChevronDownOutlineRegular, Menu, Tag } from '../components/official'

export const EXTEND_PARAM_KEYS = [
  'disableContextCaching',
  'enableReasoning',
  'enableAdaptiveThinking',
  'preserveThinking',
  'reasoningBudgetToken',
  'reasoningBudgetToken32k',
  'reasoningBudgetToken80k',
  'reasoningMode',
  'textVerbosity',
  'thinking',
  'thinkingBudget',
  'urlContext',
  'imageAspectRatio',
  'imageAspectRatio2',
  'imageResolution',
  'imageResolution2',
] as const

export function ExtendParamsSelect({ value, onChange, t, disabled = false }: { value: string[], onChange: (value: string[]) => void, t: ClientTranslate, disabled?: boolean }): ReactElement {
  const [open, setOpen] = useState(false)
  const labelOf = (key: string): string => t(`provider.extendParam.${key}` as ClientLocaleKey)
  const hintOf = (key: string): string => t(`lobe.providerModels.item.modelConfig.extendParams.options.${key}.hint` as ClientLocaleKey)
  const items = EXTEND_PARAM_KEYS.map(key => ({
    id: key,
    label: (
      <span className="flex flex-col gap-0.5 whitespace-normal">
        <span className="text-[13px] font-medium leading-5">
          {value.includes(key) ? '✓ ' : ''}
          {labelOf(key)}
        </span>
        <span className="text-[11px] leading-4 text-[var(--dsw-alias-label-tertiary)]">
          {hintOf(key)}
        </span>
      </span>
    ),
  }))
  return (
    <div className="flex flex-col gap-2">
      <Menu
        open={open}
        items={items}
        onSelect={(id) => {
          onChange(value.includes(id) ? value.filter(item => item !== id) : [...value, id])
        }}
        onClose={() => setOpen(false)}
        portal
        side="bottom"
        maxVisibleRows={10}
        minWidthFromAnchor
        anchor={(
          <button
            type="button"
            className="inline-flex h-9 w-full min-w-0 items-center justify-between gap-3 rounded-[var(--dsw-radius-md)] border-0 bg-[var(--dsw-alias-bg-module-platform)] px-3.5 text-left text-[14px] leading-[22px] text-[var(--dsw-alias-label-primary)] transition-colors hover:bg-[var(--dsw-alias-interactive-bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-state-business-primary)] disabled:cursor-default disabled:opacity-50"
            aria-label={t('lobe.providerModels.item.modelConfig.extendParams.title')}
            aria-haspopup="menu"
            aria-expanded={open}
            disabled={disabled}
            onClick={() => setOpen(current => !current)}
          >
            <span className="min-w-0 truncate">
              {value.length === 0
                ? t('lobe.providerModels.item.modelConfig.extendParams.placeholder')
                : t('provider.extendParamSelected', { count: value.length })}
            </span>
            <IconChevronDownOutlineRegular size={14} />
          </button>
        )}
      />
      {value.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {value.map(key => <Tag key={key} tone="info">{labelOf(key)}</Tag>)}
        </div>
      )}
    </div>
  )
}
