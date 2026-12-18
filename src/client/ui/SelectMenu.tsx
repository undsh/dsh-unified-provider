import type { ReactElement } from 'react'
import { useState } from 'react'
import { IconChevronDownOutlineRegular, Menu } from '../components/official'

export interface SelectMenuOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectMenuProps {
  value: string
  options: SelectMenuOption[]
  onChange: (value: string) => void
  ariaLabel: string
  disabled?: boolean
  className?: string
  maxVisibleRows?: number
  placeholder?: string
}

export function SelectMenu({ value, options, onChange, ariaLabel, disabled = false, className = '', maxVisibleRows = 10, placeholder }: SelectMenuProps): ReactElement {
  const [open, setOpen] = useState(false)
  const selected = options.find(option => option.value === value)
  const items = options.map(option => ({
    id: option.value,
    label: option.label,
    ...(option.disabled === true ? { disabled: true } : {}),
  }))
  return (
    <Menu
      open={open}
      items={items}
      selectedId={value}
      onSelect={(id) => {
        setOpen(false)
        if (id !== value)
          onChange(id)
      }}
      onClose={() => setOpen(false)}
      portal
      side="bottom"
      maxVisibleRows={maxVisibleRows}
      minWidthFromAnchor
      anchor={(
        <button
          type="button"
          className={`inline-flex h-9 min-w-0 items-center justify-between gap-3 rounded-[var(--dsw-radius-md)] border-0 bg-[var(--dsw-alias-bg-module-platform)] px-3.5 text-left text-[14px] leading-[22px] text-[var(--dsw-alias-label-primary)] transition-colors hover:bg-[var(--dsw-alias-interactive-bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dsw-alias-state-business-primary)] disabled:cursor-default disabled:opacity-50 ${className}`}
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen(current => !current)}
        >
          <span className={`min-w-0 truncate ${selected === undefined ? 'text-[var(--dsw-alias-label-tertiary)]' : ''}`}>{selected?.label ?? placeholder ?? value}</span>
          <IconChevronDownOutlineRegular size={14} />
        </button>
      )}
    />
  )
}
