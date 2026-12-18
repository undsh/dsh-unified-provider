import { HTTPError } from 'h3'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value))
    throw new HTTPError({ status: 400, message: `请求体 ${label} 无效` })
  return value
}

export function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0)
    throw new HTTPError({ status: 400, message: `${label} 必须是非空字符串` })
  return value
}

export function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean')
    throw new HTTPError({ status: 400, message: `${label} 必须是布尔值` })
  return value
}
