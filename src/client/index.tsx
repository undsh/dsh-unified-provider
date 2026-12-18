import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactElement } from 'react'
import { dicts, NS } from './locales'
import { UnifiedProviderSection } from './ui/UnifiedProviderSection'

export const inject = ['slots', 'locale'] as const

function UnifiedProviderSectionIcon({ size }: { size: number, active: boolean }): ReactElement {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="up-nav-a" x1="8" y1="7" x2="28" y2="15" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8AB4FF" />
          <stop offset="1" stopColor="#4D6BFE" />
        </linearGradient>
        <linearGradient id="up-nav-b" x1="16" y1="15" x2="32" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#80D7CA" />
          <stop offset="1" stopColor="#2BAA92" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="24" height="10" rx="4" fill="url(#up-nav-a)" />
      <rect x="6" y="18" width="12" height="12" rx="4" fill="url(#up-nav-b)" />
      <circle cx="25" cy="24" r="5" fill="#F2B84B" />
      <path d="M22.8 24h4.4M25 21.8v4.4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, 'zh', dicts.zh), 'dsh-unified-provider: locale zh')
  ctx.effect(() => ctx.locale.register(NS, 'en', dicts.en), 'dsh-unified-provider: locale en')
  const t = ctx.locale.bind(NS)
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'unified-provider',
    order: 20,
    label: () => t('settings.title'),
    locale: NS,
  }, UnifiedProviderSection))
  ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
    name: 'settings.section.icon',
    id: 'unified-provider',
  }, UnifiedProviderSectionIcon))
}
