# dsh-unified-provider architecture

Status: implemented, DSH 0.3.0-rc.3.

## Scope

- Adds a separate 服务商 settings section on top of the official 模型 page; the official page, onboarding, and official routes remain unchanged.
- LobeHub provider settings layout without LobeHub's provider sidebar: service grid → provider detail → model list/editor. The visual shell uses DSH primitives and DSH theme tokens rather than LobeHub UI.
- Uses the official npm `model-bank` package at runtime for provider cards and model metadata (filtered to 90 providers / 1,981 models, nine model types; `lobehub`/`lobebase` excluded), plus real runtime operations from DSH.
- Chat models can be used by DSH. Enabled ASR models are additionally registered with the optional DSH `speechToText` service when the official voice-input bundle is present; they are not chat models. Image/video/embedding/TTS/text2music/realtime/decision models remain configuration-only; the rejected chat-type media adapter layer was removed.

## Host

- `src/index.ts` registers the H3 server in a `ctx.effect` and starts the `providers` service. The service gets the active plugin context through `getServerContext<Context>(server)`.
- `src/server/index.ts` is a `dsh-h3` `defineWebServer`. Its middleware calls `ctx.connection.admit()` (including the `connection.authentication` injection) and rejects unauthenticated requests. Every `/api/unified-provider/*` route is behind that check.
- `src/server/routes/*.ts` validate input with small H3 helpers and call `providers` methods; expected failures are HTTPErrors.
- `src/service/providers.ts` is the only domain service module. It exports `providers = defineService({...})`; the `ProviderRuntime` class and all mutable queues/attempt maps are module-private. Public DTOs live in `src/service/providers.types.ts`.
- `src/storage/state-store.ts` owns the JSON file with an atomic temp-write/rename and a serialized transaction queue. Unreadable JSON fails loudly and is not overwritten.
- `src/lib/pi-ai-profiles.ts` builds/reads `llm-pi-ai` profiles; `src/lib/lobehub-adapters.ts` maps catalog providers to the four pi-ai-configurable protocols; `src/lib/oauth-providers.ts` maps the three OAuth providers to pi-ai's native routes. Helpers live outside `src/service` on purpose.
- `src/catalog/snapshot.ts` reads `getDefaultModelProviderList()` and `LOBE_DEFAULT_MODEL_LIST` from npm `model-bank`; only small localization and runtime-URL JSON files live in `src/catalog/`. `scripts/build-runtime.ts` regenerates the runtime-URL map from a local LobeHub checkout.

## Chat registration and sync

- Chat providers are written to `llm-pi-ai.providers[routeKey]` with explicit enabled chat models only when enabled and ready. Ordinary providers use `lobe-<providerId>` route keys (custom providers use `lobe-custom-<id>`) and are declared through `ctx.llm.registerConfigurableProviders` so the official 模型 page lists and edits them.
- OAuth providers (`chatgpt`, `githubcopilot`, `supergrok`) use pi-ai catalog routes `openai-codex`, `github-copilot`, `xai`. Their profiles omit `api`, `baseURL` and `apiKeyEnv`; this is the only way to inherit pi-ai's native endpoint/protocol and refreshable OAuth grant.
- Existing `llm-pi-ai` profiles are imported at startup, keeping their original route keys and credential references; non-LobeHub routes become custom imported providers. New profiles created in the official page are reconciled through the same path.
- `settings/document-updated` (namespace `llm-pi-ai`) schedules a reconciliation: profile route → provider state, model enabled overrides, custom model metadata, config baseURL, apiKeyEnv, and removed profile → disabled. Our own writes are compared structurally and produce no state change, so there is no write loop. `knownProfileRoutes` distinguishes a profile that disappeared from a provider that never had one.
- OAuth login uses `ctx.authorization.begin` for the flow registered by dsh-llm-pi-ai. Start/poll/prompt/answer/cancel/sign-out are exposed through the authenticated H3 API. The UI defaults to device-code when that prompt option is present and automatically opens the verification URL in a browser window. Sign-out deletes only the `llm-pi-ai/<route>` credential record.

## NearToken integration

NearToken is a synthetic provider card outside the model-bank catalog. Its provider identity and UI live under `src/lib/neartoken.ts` and `src/client/ui/NearTokenPanel.tsx`; the host does not add H3 routes or a second provider. The card is enabled by default and lives in the normal enabled-provider group with no featured treatment or separate section. Without the separate `dsh-neartoken` bundle installed, its detail page shows one install button; the client calls the DSH Plugin Manager Remote (`remote.pluginManager.listBundles`, `installBundle`, `setBundleEnabled`) and shows reload/restart guidance from the outcome. With the bundle installed, it calls the bundle's own authenticated `/neartoken/status|authorize|cancel|open|logout|models` routes. Account/model state therefore belongs to `dsh-neartoken`; our state never creates a `lobe-neartoken` profile and never stores its token. Its sign-in writes the credential under the bundle's own reference.

## Official ASR

When the optional `speechToText` service is present (official experimental voice-input bundle), enabled OpenAI-compatible ASR models are registered as cloud providers through that service. The model ID is namespaced `dsh-unified-provider:asr:<provider>:<model>`. Requests go to the provider's `/audio/transcriptions` with the resolved credential and WAV input. The registrations are reconciled with provider enable/config/key changes.

## Client

- `src/client/index.tsx` registers locale dictionaries, the `settings.section` entry `unified-provider` (label 服务商), and its monochrome `settings.section.icon` using the official theme icon set. It also injects the NearToken install/enable closures.
- NearToken is an external provider whose lifecycle stays with the `dsh-neartoken` bundle. Our client calls its authenticated `/neartoken/status|authorize|cancel|open|logout|models` routes, and uses `remote.pluginManager` to install/enable that bundle. It is rendered as an ordinary enabled provider (supplied PNG logo, no special section), never as an `llm-pi-ai` profile of ours.
- Pages/components are in `src/client/ui/`. Controls are official `@deepseek-ai/dsh-client-ui-primitives` exports through `src/client/components/official.ts`; selectors are official `Menu` surfaces with `maxVisibleRows=10`, not native selects.
- State is loaded from the H3 API and updated from returned snapshots; UI-only state (selected provider, tabs, query, drafts) is local React state. No second backend store.
- Styling follows official settings spacing from `dsh-client-ui-settings-general` and `dsh-client-ui-settings-models`; see `docs/ui-guidelines.md`.

## Persistence

`$DSH_HOME/state/unified-provider/state.json` (version 1) stores per-provider enable/config/apiKeyRef/model overrides/custom models/custom provider metadata and imported profile bookkeeping. Secrets are only DSH credential values; HTTP never includes them. No database is used.

## Verification

- Unit tests cover the model-bank provider/model catalog, state file transactions, route/credential naming, and pi-ai chat profile projection.
- Manual verification in an isolated DSH_HOME: H3 auth, real browser UI, settings page, DSH models page, save key + enable, official model page editing reflected in our state, import of existing `llm-pi-ai` profiles (built-in `openai` and custom `legacy-test`), real OpenAI discovery failure path, and a real ChatGPT OAuth device-code start/poll/cancel.
- `docs/ui-guidelines.md` records the standing UI review rules; every future UI change should keep following it.
