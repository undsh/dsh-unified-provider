import type { CatalogSnapshot, LookupLabels } from '../../types/provider'
import { defineEventHandler } from 'h3'
import { CATALOG, LABELS, SNAPSHOT_META } from '../../catalog/snapshot'

export interface CatalogPayload {
  snapshot: CatalogSnapshot
  labels: LookupLabels
  meta: typeof SNAPSHOT_META
}

export const getCatalog = defineEventHandler((): unknown => {
  return {
    snapshot: CATALOG as CatalogSnapshot,
    labels: LABELS as LookupLabels,
    meta: SNAPSHOT_META,
  }
})
