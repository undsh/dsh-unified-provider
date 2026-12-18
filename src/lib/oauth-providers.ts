/** LobeHub OAuth device-flow providers and the pi-ai catalog routes that carry their native auth. */
export const OAUTH_ROUTE_KEYS: Readonly<Record<string, string>> = {
  chatgpt: 'openai-codex',
  githubcopilot: 'github-copilot',
  supergrok: 'xai',
}

export function oauthRouteKeyFor(providerId: string): string | undefined {
  return OAUTH_ROUTE_KEYS[providerId]
}

export function lobeProviderIdForOAuthRoute(routeKey: string): string | undefined {
  return Object.entries(OAUTH_ROUTE_KEYS).find(([, route]) => route === routeKey)?.[0]
}

export function isOAuthProviderId(providerId: string): boolean {
  return OAUTH_ROUTE_KEYS[providerId] !== undefined
}

export function oauthCredentialKey(routeKey: string): string {
  return `llm-pi-ai/${routeKey}`
}
