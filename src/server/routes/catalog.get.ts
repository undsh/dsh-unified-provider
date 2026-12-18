import type { CatalogSnapshot, LookupLabels } from '../../types/provider'
import type { ServerOptions } from '../index'
import { getServerOptions } from 'dsh-h3/utils'
import { defineEventHandler } from 'h3'
import { CATALOG, LABELS, SNAPSHOT_META } from '../../catalog/snapshot'

export interface CatalogPayload {
  snapshot: CatalogSnapshot
  labels: LookupLabels
  meta: typeof SNAPSHOT_META
}

export const getCatalog = defineEventHandler((event): CatalogPayload => {
  getServerOptions<ServerOptions>(event)
  return {
    snapshot: CATALOG as CatalogSnapshot,
    labels: LABELS as LookupLabels,
    meta: SNAPSHOT_META,
  }
})
