const reserved = new Set([
  '__proto__',
  'prototype',
  'constructor',
  'host',
  'origin',
  'referer',
  'user-agent',
  'accept',
  'accept-encoding',
  'connection',
  'keep-alive',
  'upgrade',
  'te',
  'trailer',
  'transfer-encoding',
  'expect',
  'via',
  'forwarded',
  'x-real-ip',
  'x-http-method',
  'x-http-method-override',
  'x-method-override',
  'anthropic-version',
])

function allowed(name: string, value: unknown): value is string {
  const key = name.toLowerCase()
  return /^[\w!#$%&'*+.^`|~-]{1,128}$/u.test(name)
    && !reserved.has(key)
    && !/^(?:proxy|sec|content|x-forwarded|x-original|x-rewrite|x-dsh)-/u.test(key)
    && !/auth|cookie|credential|token|secret|password|signature|session|key/u.test(key)
    && typeof value === 'string' && /^[\x20-\x7E]{1,2048}$/u.test(value) && value.trim().length > 0
    && !/\b(?:bearer|basic)\s+|\bsk-|\bgh[pousr]_|\beyJ[\w-]+\.|\$\{|(?:api[-_]?key|password|token|secret)=/iu.test(value)
}

export class ProviderHeaderError extends Error {}

export function normalizeProviderHeaders(input: unknown): Record<string, string> {
  if (input === null || typeof input !== 'object' || Array.isArray(input) || ![Object.prototype, null].includes(Object.getPrototypeOf(input)))
    throw new ProviderHeaderError('请求头必须是键值对象')
  const entries = Object.entries(input)
  if (entries.length > 32)
    throw new ProviderHeaderError('请求头最多 32 项')
  const names = new Set<string>()
  const headers: Record<string, string> = {}
  for (const [name, value] of entries) {
    if (!allowed(name, value))
      throw new ProviderHeaderError('请求头无效，不能包含凭据、保留字段、空值或非可打印 ASCII 字符')
    const key = name.toLowerCase()
    if (names.has(key))
      throw new ProviderHeaderError('请求头名称不能重复（不区分大小写）')
    names.add(key)
    headers[name] = value.trim()
  }
  return headers
}

export function publicProviderHeaders(input: unknown): Record<string, string> {
  if (input === null || typeof input !== 'object' || Array.isArray(input))
    return {}
  const entries = Object.entries(input)
  const names = entries.map(([name]) => name.toLowerCase())
  if (entries.length > 32 || new Set(names).size !== names.length)
    return {}
  return Object.fromEntries(entries.filter(([name, value]) => allowed(name, value)))
}

export function hasProtectedHeaders(headers: Record<string, string> | undefined): boolean {
  return headers != null && Object.keys(headers).length > Object.keys(publicProviderHeaders(headers)).length
}
