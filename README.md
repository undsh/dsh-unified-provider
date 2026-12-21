<h1 align="center">DSH Unified Provider</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Providers-80-176B54?style=flat-square" alt="80 个可选服务商">
  <img src="https://img.shields.io/badge/DSH-0.3.0--rc.3-176B54?style=flat-square" alt="DSH 0.3.0-rc.3">
  <img src="https://img.shields.io/badge/license-MIT-176B54?style=flat-square" alt="MIT 许可">
</p>

<p align="center">
  在 DeepSeek Harness 中统一管理 <strong>80 家模型服务商</strong>，也可接入自定义网关。
</p>

| DSH Tauri · 独立设置页 | 官方 Dialog · 设置弹窗 |
| --- | --- |
| ![DSH Tauri 服务商设置页](./docs/assets/providers-tauri.png) | ![DSH 官方设置弹窗中的服务商列表](./docs/assets/providers.png) |

## 特性

- 🔌 **服务商管理**：搜索、启停服务商，添加自定义网关，检查 API 连通性。DeepSeek 和 NearToken 默认启用。
- 🧩 **模型管理**：从服务商获取模型列表或手动添加模型，与 DSH 的 **设置 → 模型** 同步对话配置。
- 🔐 **凭据与登录**：API Key 由 DSH 凭据服务保存。ChatGPT、GitHub Copilot 和 SuperGrok 支持账号授权，NearToken 需另装 `dsh-neartoken`。
- 🎙️ **语音输入**：将 OpenAI 兼容的语音识别模型接入 DSH 官方语音输入插件。

## 📦 安装

需要 DSH `^0.3.0-rc.3`。克隆仓库后，在项目根目录安装到 `web` 配置：

```bash
pnpm install --frozen-lockfile
dsh plugin --profile web add --ignore-scripts "link:$PWD" dsh-taiwind@0.4.1
dsh --profile web
```

## 🚀 快速开始

1. 打开 **设置 → 服务商**，选择服务商，保存 API Key 或登录账号。
2. 启用服务商和所需模型。
3. 在会话中选择对话模型。使用语音时，在 **插件 → 语音输入 → 识别服务** 中手动选择 **OpenAI · Whisper** 等已启用的 ASR 模型。「自动」只在 DeepSeek 云端和本地 SenseVoice 之间选择。

| ChatGPT 账号与模型列表 | 语音输入与识别服务 |
| --- | --- |
| ![ChatGPT 服务商配置](./docs/assets/provider-detail.png) | ![已选中 OpenAI · Whisper 云端识别](./docs/assets/voice-input-providers.png) |

## 🛠️ 本地开发

使用符合 [package.json](./package.json) 要求的 Node.js 和 pnpm，在仓库根目录运行：

```bash
pnpm install --frozen-lockfile
pnpm run setup:dsh
pnpm run dev:dsh
```

开发实例默认使用独立的临时目录。要跨次保留测试配置，可将 `DSH_DEV_HOME` 指向专用目录，不要指向日常使用的 DSH 目录。

[架构与配置同步](./docs/architecture.md) · [测试与验证](./docs/specs/testing.md) · [第三方来源与更新](./THIRD_PARTY_NOTICES.md) · MIT 许可
