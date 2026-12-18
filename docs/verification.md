# Verification record

All dates are 2026-12-18 (Asia/Shanghai). These checks were run during this conversation; this file records the commands and observed results. No request interception, fake Context, or manufactured provider response was used.

## Automated gates

- `node_modules/.bin/tsc --noEmit` → exit 0.
- `node_modules/.bin/eslint` → exit 0.
- `node_modules/.bin/vitest run --project unit` → 3 files, 10 tests passed.
- `node_modules/.bin/tsdown` → host `dist/index.js` and client `dist/client.cjs` built; publint reported no issues.
- `DSH_E2E_REQUIRED=1 DSH_E2E_DSH=… DSH_E2E_CHROMIUM=… node_modules/.bin/vitest run --project e2e` → 1 file, 3 tests passed (15.57 s). The E2E packs nothing: it links the checkout into a fresh `DSH_HOME`, starts the real DSH web server on an ephemeral port, opens it in Chromium, and drives the real settings UI. It covers search/filter, saving a test API key + enabling OpenAI, the generated `lobe-openai` profile in `cordis.patch.yml`, the official 模型 page row, and a 401 for an unauthenticated API request. It intentionally uses a fake provider key to exercise configuration only; it does not claim that key can call a provider.

## Manual checks against real DSH

- Fresh isolated DSH home: plugin loaded, locale and settings section registered, page rendered with zero console errors.
- Unauthenticated `GET /api/unified-provider/state` → HTTP 401.
- `POST providers/check` for `openai` with an invalid test key → `{"ok":false,"error":"https://api.openai.com/v1/models answered 401; check the API key"}` after about 0.5 s (real network call to OpenAI, not a fake).
- `POST models/fetch` with the same invalid key → HTTP 400 with the same upstream message.
- Existing `llm-pi-ai` profiles import (fresh home with a pre-written official `openai` profile and a custom-legacy `legacy-test` profile): `importedProfiles` retained both original route keys, mapped `openai` to provider id `openai`, kept `apiKeyEnv` references, and turned `legacy-test` into an enabled custom imported provider with a `legacy-chat` model. No secret value was copied.
- Official 模型 page: after enabling OpenAI from our API, the page shows the OpenAI row; opening its editor shows route `lobe-openai`. Editing its **API 地址** from `https://api.openai.com/v1` to `https://api.openai.com/v1/` and saving updated our state's `config.baseURL` through `settings/document-updated`; the value was restored afterwards.
- OAuth: for `chatgpt`, `githubcopilot` status reports `available:true`. `start` on ChatGPT auto-chooses device code (no login-method prompt), returns a real `auth.openai.com/codex/device` URL/code via the DSH authorization flow, and opens it in a browser window in the real UI; the attempt was cancelled and no account signed in. No real credential was created.
- Custom provider API round trip: create (`smoke-provider`, OpenAI-compatible, test base URL) → update name → delete; all 200 and the provider disappeared from state. `preview-custom` was also created through the same API earlier.
- Model reset and clear-remote endpoints returned 200. They were smoke-tested, not browser-driven.

## Not yet verified / not implemented

These gaps are recorded so the final report does not overstate coverage:

- Non-chat model connectivity checks/model listing are not implemented; the current discovery path covers DSH's configurable chat protocols.
- Special provider forms beyond OAuth (e.g. Bedrock AWS keys, Azure deployment fields, Cloudflare, Vertex, ComfyUI) are not implemented. Generic API-key/base-URL fields work for the four pi-ai-configurable protocols.
- Model batch select/toggle and drag sorting are not implemented.
- `settings.extendParams`, added to match LobeHub's model editor, is stored on custom/shadow model cards but is not translated into pi-ai runtime options.
- The E2E is not run on Windows in this session through the official global CLI wrapper; local execution used an environment wrapper around the Desktop CLI. CI is configured to run the same test with the npm CLI on Ubuntu/Windows/macOS.
