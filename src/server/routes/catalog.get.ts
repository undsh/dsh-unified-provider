import type { CatalogSnapshot, LookupLabels } from '../../types/provider'
import { defineEventHandler } from 'h3'
import { CATALOG, LABELS, SNAPSHOT_META } from '../../catalog/snapshot'
import { defaultBaseURL } from '../../lib/lobehub-adapters'

export interface CatalogPayload {
  snapshot: CatalogSnapshot
  labels: LookupLabels
  meta: typeof SNAPSHOT_META
}

export const getCatalog = defineEventHandler((): unknown => {
  return {
    snapshot: {
      ...CATALOG,
      providers: CATALOG.providers.map((provider) => {
        const endpoint = defaultBaseURL(provider.id)
        return endpoint === undefined ? provider : { ...provider, defaultBaseURL: endpoint }
      }),
    } satisfies CatalogSnapshot,
    labels: LABELS as LookupLabels,
    meta: SNAPSHOT_META,
  }
})
