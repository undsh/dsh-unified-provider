/** DSH ships this provider itself; this plugin only configures its official API-key credential. */
export const OFFICIAL_DEEPSEEK_PROVIDER_ID = 'deepseek'
export const OFFICIAL_DEEPSEEK_ROUTE_KEY = 'deepseek-official'
export const OFFICIAL_DEEPSEEK_API_KEY_REF = 'DEEPSEEK_API_KEY'

export function isOfficialDeepSeek(providerId: string): boolean {
  return providerId === OFFICIAL_DEEPSEEK_PROVIDER_ID
}
