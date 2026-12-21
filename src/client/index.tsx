import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReactElement } from 'react'
import { IconLayersOutlineRegular } from './components/official'
import { dicts, NS } from './locales'
import { ensureNearTokenPlugin, setNearTokenPluginEnabled } from './neartoken-install'
import { UnifiedProviderSection } from './ui/UnifiedProviderSection'

export const inject = ['slots', 'locale'] as const

function UnifiedProviderSectionIcon({ size }: { size: number, active: boolean }): ReactElement {
  return <IconLayersOutlineRegular size={size} />
}

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, 'zh', dicts.zh), 'dsh-unified-provider: locale zh')
  ctx.effect(() => ctx.locale.register(NS, 'en', dicts.en), 'dsh-unified-provider: locale en')
  const t = ctx.locale.bind(NS)
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'unified-provider',
    order: 15,
    label: () => t('settings.title'),
    locale: NS,
    inject: () => ({
      installNearToken: () => ensureNearTokenPlugin(ctx),
      setNearTokenEnabled: (enabled: boolean) => setNearTokenPluginEnabled(ctx, enabled),
    }),
  }, UnifiedProviderSection))
  ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
    name: 'settings.section.icon',
    id: 'unified-provider',
  }, UnifiedProviderSectionIcon))
}
