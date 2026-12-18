# dsh-unified-provider architecture decisions

Status: agreed design, implementation in progress (2026-12-18).

## Scope

- Add a separate settings section named 服务商. Keep the official 模型 settings page, its onboarding, and official routes unchanged.
- The new page reproduces the LobeHub provider settings layout and interaction without LobeHub's provider sidebar: provider card grid → provider detail → model list/editor.
- The page is powered by a static snapshot of LobeHub's built-in provider and model catalog. It does not call LobeHub services or use LobeHub's runtime. Provider id `lobehub` and `lobebase` are excluded. Snapshot: 90 providers, 1,981 model cards, all nine LobeHub model types.
- Model configuration is real for every type. The six visible screenshot tabs are 全部 / 对话 / 图片 / 视频 / 向量化 / TTS; ASR, text2music and decision models are configured in the same way and counted in 全部.
- Real operations: provider connectivity check, model-list fetch, OAuth device flow, special provider credential forms, custom providers, full model add/edit/delete/toggle. Chat models are also actually usable from DSH; non-chat models are configuration-only for now and must not enter a chat model selector.
- Chat registration follows DSH: only chat models of providers that are enabled and whose required credentials/configuration are complete are registered. DSH official pi-ai is the adapter base. New routes use an independent `lobe-<id>` key (no takeover of same-name built-in routes).
- The official 模型 page must be able to see and edit our chat providers, and our page must show edits made there. Chat profiles are therefore stored as DSH `llm-pi-ai` provider profiles and discovered through `llm.registerConfigurableProviders`; DSH settings is the shared chat-provider interface. LobeHub metadata, non-chat model state, and per-provider selection are in plugin state.
- Import existing DSH `llm-pi-ai` provider profiles once (Q11 A). Preserve their route keys and credential references rather than duplicating them.
- Persistence has no database: non-secret plugin state in a JSON file under `$DSH_HOME/state/`; credentials only through DSH credentials; HTTP responses never include secrets.
- The template conventions from `undsh/starter-plugin` apply, updated for DSH 0.3.0-rc.3: dsh-h3 server routes with explicit authentication, dsh-taiwind CSS, host/client plugin split, public slots only, no mock-based tests, real isolated CLI/browser E2E, OIDC release workflow.

## Host architecture

- `src/index.ts`: Host apply, required services (`webServer`, `llm`, optionally `settings`, `credentials`), server activation inside `ctx.effect`, configurable provider directory, and initial state/import/sync.
- `src/server/index.ts`: `defineWebServer` H3 route groups. Every route authenticates through the Host connection admission rather than relying on dsh-h3's anonymous registration.
- `src/server/routes/*.ts`: one method/file; parse and validate input, call services, return JSON DTOs. Expected HTTP failures throw `HTTPError`.
- `src/service/*`: provider state store (atomic JSON write, explicit failure on unreadable data), LobeHub snapshot access, catalog mapping, `llm-pi-ai` profile projection/import, credential handling, connectivity checks, model discovery, and OAuth.
- `src/catalog/`: generated static snapshot and labels, plus metadata with the LobeHub commit and counts. `scripts/build-catalog.ts` regenerates it from a local LobeHub checkout.

## Client architecture

- `src/client/index.ts`: locale registration and `settings.section` registration for 服务商. No business logic in the entry.
- `src/client/ui/`: provider grid, provider detail form, model list, model editor, custom provider editor, and special provider fields.
- Uses `ctx.slots`, `ctx.locale`, and the host's H3 API through generated GenAPI functions. State stays in DSH's client store/compartments; UI-only state (tabs, filters, drafts) lives in components.
- Current DSH 0.3.0-rc.3 documentation forbids loading Harness Client UI packages at runtime. The starter's "official components" requirement is met by reproducing the official primitives' markup, ARIA, sizing and behavior with Tailwind and `--dsw-alias-*` tokens (type-only imports where useful); no `@deepseek-ai/dsh-client-ui-primitives` runtime import.
- No provider sidebar and no global provider search/sort. Put add-provider in the page header; filter/search models inside the model list as LobeHub does.

## Chat ↔ DSH integration

- Add `llm.registerConfigurableProviders` entries for LobeHub chat providers with `settingsNs: 'llm-pi-ai'`, `settingsPath: ['providers', routeKey]`, so the official model page can discover and edit them.
- Sync an enabled, ready, chat-capable provider to `llm-pi-ai.providers[routeKey]` with explicit models (only enabled chat models). Do not register non-chat model entries. Remove our projection when disabled or no longer usable.
- Subscribe to settings and LLM registry notifications. External edits in the official model page (profile values, model list, removal) update our state; avoid write loops by comparing the external profile with the last projection.
- Diagnostics and provider-specific mapping (pi-ai protocol, base URL, special auth) belong in a dedicated adapter mapping, not in UI components.
- Existing DSH provider profiles, including non-LobeHub routes, are imported on first run. The built-in DSH providers and their routes remain untouched.

## Verification

- Pure business rules are tested directly; no mocks/fakes at any boundary (per `docs/specs/testing.md`).
- E2E uses an isolated DSH_HOME/profile, the real DSH CLI and browser, and asserts configured providers/models persist and appear in the official model page.
- Delivery requires lint, typecheck, tests, build, real E2E, and a review of the packaged file list.

## Known open implementation details

- Mapping LobeHub providers to pi-ai wire protocols and default base URLs for prefixed routes; special auth fields/OAuth; connectivity and model discovery implementation per provider.
- Provider catalog default visibility is a template default, not user state: per-install enabled/model flags start from snapshot defaults and then evolve independently.

## Service layer

- Domain services live in `src/service` and export one `defineService` object each (`providers` in `src/service/providers.ts`). Shared types live in `src/service/providers.types.ts`.
- The runtime class is private to the service module; server context comes from `getServerContext<Context>(server)` and mutable state/queues live in module scope, following `dsh-supermesh`.
- Storage stays in `src/storage/state-store.ts`; static LobeHub policy/projection helpers live under `src/lib` and `src/utils`.

## OAuth providers

- `chatgpt`, `githubcopilot`, and `supergrok` use DSH's authorization seam (`ctx.authorization.begin`) and pi-ai's native OAuth routes (`openai-codex`, `github-copilot`, `xai`). Their profiles omit `api`, `baseURL`, and `apiKeyEnv` so the installed pi-ai provider keeps its endpoint, protocol, and refreshable OAuth credentials.
- The Host exposes start/poll/prompt/answer/cancel/sign-out over our authenticated H3 API. UI stages are in memory only; the credential record itself belongs to `llm-pi-ai`.
- OAuth login, onboarding state and custom-provider creation intentionally do not use a database.
