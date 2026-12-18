# dsh-unified-provider

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的 LobeHub 风格「服务商」设置页。它在 DSH 设置中增加一个独立的 `服务商` section，保留官方 `模型` 页面，并把可用的 chat 服务商接到 DSH 官方 pi-ai adapter。

![服务商设置页](./docs/assets/providers.png)

## 功能

- **服务商网格**：按「已启用 / 未启用自定义 / 未启用」分组，响应式两列（可用宽度足够时三列），输入即筛选，不维护 LobeHub 的 provider 侧栏。
- **服务商配置**：API Key 通过 DSH `ctx.credentials` 保存（从不写入插件 JSON 或返回浏览器）、API 代理地址、Responses API，以及真实连通性检查。Codex/Hub 默认地址按完整提供商清单解析并以 placeholder 显示（包括 OpenCode Go 的 `https://opencode.ai/zen/go/v1`、Kimi Coding Plan、Ollama 等；未配置时输入框保持为空，不伪装成已保存值）；仅真正需要用户自定端点的 Azure/Vertex/Bedrock/Cloudflare/Fal/ComfyUI/New API 保留空地址。
- **模型列表**：默认只展示 DSH 能消费的 chat 与 ASR 模型类型，支持搜索、启用/停用、添加/编辑/删除、从 `llm-pi-ai` 模型发现接口远程获取、清除获取的模型、重置所有修改、30 条分步展开。图片、视频、embedding、TTS、text2music、realtime、decision 及其专属提供商卡片由前端常量隐藏，数据和后端逻辑仍保留。
- **未支持能力的 UI 开关**：集中在 `src/config/constants.ts`，每个常量写明隐藏原因：`SHOW_MEDIA_MODEL_TYPES`、`SHOW_MEDIA_ONLY_PROVIDERS`、`SHOW_MODEL_TYPE_SELECTOR`、`SHOW_MODEL_CONTEXT_WINDOW_FIELD`、`SHOW_MODEL_MAX_OUTPUT_FIELD`、`SHOW_EXTEND_PARAMS`。这些只隐藏前端，不删除状态与逻辑。
- **OAuth 服务商**：ChatGPT、GitHub Copilot、SuperGrok 不要求 API Key，使用 DSH 的 `ctx.authorization` 流程做设备码登录；默认直接选择设备码、自动打开浏览器、轮询、取消、断开。
- **NearToken**：作为普通已启用服务商显示在服务商网格里，使用提供的 Logo。没有安装 `dsh-neartoken` 时，详情页只显示「安装并启用」按钮（走 DSH Plugin Manager 的安装/启用 API）；安装后按钮变为登录。登录走 `dsh-neartoken` 已有的设备授权路由（/neartoken/status、authorize、cancel、open、logout、models），显示确认码，可在页面内取消或断开；模型白名单也保存在它的配置里，不重复注册 provider。
- **NearToken**：默认启用的普通「已启用服务商」，使用 `dsh-neartoken` 的账号登录和模型白名单；未安装 `dsh-neartoken` 时，详情页只在登录位置显示安装按钮（走 DSH Plugin Manager），安装启用后按钮变为登录。登录走站点设备授权，不在本插件里收集密码。
- **自定义服务商**：创建表单（id、名称、描述、Logo、协议、Base URL、可选 API Key），详情内编辑信息、删除；自定义服务商的模型同样参与对话路由和模型发现。
- **ASR / 官方语音输入**：启用的 OpenAI 兼容 ASR 模型会注册到 DSH `speechToText` 服务，官方 `@deepseek-ai/dsh-experimental-voice-input-bundle` 的识别服务下拉框可直接选择（如 OpenAI · Whisper / GPT-4o Mini Transcribe），录音通过该模型的 `/audio/transcriptions` 转写。
- **DeepSeek 使用官方 provider**：我们的 DeepSeek 卡片不再创建单独的 `lobe-deepseek` profile，而是把 API Key 写入官方 `DEEPSEEK_API_KEY`，走 DSH 自带的 `deepseek-official`；启动时会移除旧的 `lobe-deepseek` 并迁移旧凭据引用。
- **DSH 集成**：启用的、配置完整的 chat 服务商写入 `llm-pi-ai` 的 `providers`。普通服务商使用独立的 `lobe-<providerId>` 路由；原生 OAuth 的 3 个服务商使用 pi-ai 的 `openai-codex` / `github-copilot` / `xai` 路由，因为这些路由才继承 pi-ai 的 OAuth 实现。官方 `模型` 页面可以看到和编辑这些 profile；编辑会回写本页状态。
- **导入**：首次启动会把已有 `llm-pi-ai` profile 导入状态，保留原 route key 和 apiKeyEnv 引用，不复制密钥。
- **无数据库**：非敏感状态保存在 `$DSH_HOME/state/unified-provider/state.json`（原子写入）；密钥只走 DSH credentials。

服务商与模型清单来自 npm 上的官方 `model-bank` 包（当前依赖 `1.0.20261217035847`，来自 LobeHub 仓库）；运行时过滤掉 `lobehub` / `lobebase` 品牌后是 90 个服务商、1,981 个模型、9 种模型类型，**本仓不再 vendoring 这份清单**。更新依赖版本即可拿到新数据；模型页顶部的「获取模型列表」另外通过 DSH discovery 做远程拉取。供应商描述中英文和部分 UI 文案仍是来自 LobeHub 仓库的本地化 JSON 小文件。

## 安装

要求 DSH `0.3.0-rc.3`（或兼容的 `^0.3.0-rc.3`）。包发布后：

```bash
dsh plugin --profile web add dsh-unified-provider dsh-taiwind@0.4.1
dsh --profile web
```

然后在 **设置 → 服务商** 打开。`cordis.patch.yml` 同时插入 `dsh-unified-provider` 与 `dsh-taiwind`。

## 开发

```bash
pnpm install
pnpm run build
pnpm run typecheck
pnpm run lint --fix
pnpm run test -- --run
```

客户端是 `dist/client.cjs`（tsdown 的 CJS loader factory），Host 是 `dist/index.js`。`scripts/build-runtime.ts` 可从本地 LobeHub checkout 重新生成 base URL 映射；需要把 LobeHub 放在仓库同级的 `../lobehub`，或设置 `LOBEHUB_SOURCE`。

隔离预览的 `DSH_HOME` 必须独立于日常使用的 profile：

```bash
pnpm run build
pnpm pack --pack-destination temp
DSH_HOME="$(mktemp -d)" dsh plugin --profile web add temp/dsh-unified-provider-0.1.0.tgz dsh-taiwind@0.4.1
DSH_HOME="…" dsh web --no-open --port 0
```

## 官方页面的同步

`llm-pi-ai` 是 Host 与官方 `模型` 页面共用的聊天服务商配置层。当前 provider 的路由键、profile 来源见 `docs/architecture.md`。我们在 `settings/document-updated` 时对比 profile 并更新插件状态；外部在官方页改了 API 地址、模型列表等后，刷新「服务商」页即可看到。已有 `llm-pi-ai` profile 会被导入（测试覆盖了内置 `openai` 路由与自定义 `legacy-test` 路由）。

## 已知边界

- ASR 已接入官方语音输入 bundle（见上）。图片、视频、embedding、TTS、text2music、realtime、decision 模型可以配置、启用和编辑，但仍只是配置，不进入 DSH 会话或用于转发。曾尝试把图片/视频/音乐模型包成 chat adapter，用户明确否决后整层已删除，不再作为产品能力。
- 只有能被 DSH `llm-pi-ai` 的四种配置协议表达的服务商才会被投影成 chat 路由；依赖特殊云 SDK/认证的 provider 不会凭空注册。真实连通性检查与模型发现目前走 DSH 的 discovery 接口，主要覆盖这四种 chat 协议（OAuth 路由由 pi-ai 自己的登录与模型目录负责）。
- 当前 DSH `0.3.0-rc.3` 的 session 只支持 chat LLM 路由：`ModelModality` 只有 text/image 输入，适配器输出只有文本/推理/工具调用块，`llm-pi-ai` 的 replay 对结构化 assistant 图片输出会抛出 `UNSUPPORTED_CONTENT`。所以 1,711 个 chat 模型里声明 `imageOutput` 的 23 个虽然能被选中，但不能把生成图片作为可靠会话能力；另外 270 个非 chat 模型只做配置，无法原生进入会话模型选择器。这不是本插件不改，而是 DSH 当前没有生成模态的服务接口和 UI 契约。
- 模型数据固定到 `model-bank` 的依赖版本；升级依赖才会变化，不是实时同步。

## 许可与署名

本项目以 MIT 许可发布。第三方数据与图标见 [docs/third-party.md](./docs/third-party.md)。
