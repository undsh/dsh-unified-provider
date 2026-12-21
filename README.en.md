<h1 align="center">DSH Unified Provider</h1>

<p align="center"><a href="./README.md">简体中文</a> · English</p>

<p align="center">
  <img src="https://img.shields.io/badge/Providers-80-176B54?style=flat-square" alt="80 providers">
  <img src="https://img.shields.io/badge/DSH-0.3.0--rc.3-176B54?style=flat-square" alt="DSH 0.3.0-rc.3">
  <img src="https://img.shields.io/badge/license-MIT-176B54?style=flat-square" alt="MIT license">
</p>

<p align="center">Manage <strong>80 model providers</strong> and custom gateways in DeepSeek Harness.</p>

| DSH Tauri · Settings page | DSH · Settings dialog |
| --- | --- |
| ![Desktop provider settings](./docs/assets/providers-tauri.png) | ![Providers in the settings dialog](./docs/assets/providers.png) |

## Features

- 🔌 **Providers**: Search providers, toggle them on or off, test connectivity and add custom gateways.
- 🧩 **Models**: Fetch a model list or add models manually. Chat models sync with **Settings → Models**.
- 🔐 **Credentials**: DSH stores API keys. ChatGPT, GitHub Copilot and SuperGrok support account sign-in.
- 🎙️ **Voice input**: Use OpenAI-compatible speech recognition models in the official Voice Input plugin.

## 📦 Installation

Requires DSH `^0.3.0-rc.3`. From the cloned repository, install into the `web` profile:

```bash
pnpm install --frozen-lockfile
dsh plugin --profile web add --ignore-scripts "link:$PWD" dsh-taiwind@0.4.1
dsh --profile web
```

## 🚀 Quick start

DeepSeek and NearToken are enabled by default. NearToken requires the `dsh-neartoken` plugin.

1. Open **Settings → Providers**, choose a provider and sign in or save an API key.
2. Enable the provider and the models you want.
3. Select a chat model in a session. For speech recognition, explicitly select a model such as **OpenAI · Whisper** under **Plugins → Voice Input → Recognition service**. Auto switches only between DeepSeek cloud recognition and local SenseVoice.

| ChatGPT account and models | Speech recognition |
| --- | --- |
| ![ChatGPT settings](./docs/assets/provider-detail.png) | ![OpenAI Whisper selected](./docs/assets/voice-input-providers.png) |

## 🛠️ Development

Use the Node.js and pnpm versions specified in [package.json](./package.json).

```bash
pnpm install --frozen-lockfile
pnpm run setup:dsh
pnpm run dev:dsh
```

Each run uses a fresh temporary directory. Set `DSH_DEV_HOME` to a dedicated development directory to keep settings between runs.

[Architecture](./docs/architecture.md) · [Testing](./docs/specs/testing.md) · [Third-party notices](./THIRD_PARTY_NOTICES.md) · MIT
