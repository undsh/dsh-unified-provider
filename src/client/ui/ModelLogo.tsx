import type { ReactElement } from 'react'
import { MODEL_ICONS } from './model-icons'
import { ProviderLogo } from './provider-icons'

export function ModelLogo({ modelId, providerId, size = 20 }: { modelId: string, providerId: string, size?: number }): ReactElement {
  const id = modelId.toLowerCase()
  const match = MODEL_ICONS.find(entry => entry.patterns.some(pattern => pattern.test(id)))
  return (
    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center">
      {match === undefined
        ? <ProviderLogo id={providerId} size={size} />
        : <match.Icon size={size} />}
    </span>
  )
}
