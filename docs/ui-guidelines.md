# 服务商页面 UI 约束

这些约束来自用户对每个页面、每个组件的持续要求，改动 UI 时必须逐条检查。

## 版式与功能来源

- 页面结构和交互逐项对照 LobeHub 的 provider 设置：启用网格 → 未启用自定义 → 未启用内置；详情页是服务商配置 → 模型列表；功能要按 LobeHub 完整实现，而不是做近似示例。
- 没有 LobeHub 的 provider 侧栏，入口改为 DSH 设置的独立 `服务商` section；节标题为 `服务商`，导航栏必须通过 `settings.section.icon` 提供官方单色的服务商图标，与通用设置、模型等图标风格一致，不要单独用彩色品牌图。
- 服务商列表顶部提供搜索输入框，输入即实时筛选服务商，不另设搜索按钮。
- 保留 DSH 官方 `模型` 页面、欢迎流程、`deepseek-official` 和 `deepseek-account` 路由，不替换它们。
- 模型类型覆盖 chat、image、video、embedding、ASR、TTS、text2music、realtime、decision；chat 之外的类型只配置，不进入 chat registry。

## 组件

- 按钮、输入框、开关、复选框、Modal、Pill、Tag、Tooltip、状态与图标一律使用 `@deepseek-ai/dsh-client-ui-primitives`。
- 官方组件统一经 `src/client/components/official.ts` 导出。不要自建 `Button`、`Switch`、`Input`、`TextInput`、`Modal`、`CountBadge` 等替代控件。
- 所有选择器都使用官方 `Menu` 做成设置页风格的 selector（与官方通用设置里的权限选择器一致），不得使用原生 `<select>`；长列表的菜单必须设置 `maxVisibleRows`（当前 10 行），避免拉成整屏。
- 业务布局用 Tailwind 和 `--dsw-*` 主题变量。
- 自定义模型编辑用官方 `Modal`，不要自己写 fixed overlay；确认删除也不使用原生 `window.confirm`。
- 所有交互按钮必须有真实动作，不能用空回调或永久 disabled 代替尚未实现的功能。

## 间距、字体与色彩

- 以当前安装版本的官方设置页源码为准，特别是 `dsh-client-ui-settings-general`、`dsh-client-ui-settings-models` 和插件设置页（如 `dsh-experimental-client-ui-voice-input`），不要凭感觉定尺寸。
- 通用设置页的骨架：根容器纵向 flex、`gap: 28px`、上下 padding `8px 0`、宽度 100%、`max-width: 720px`；页标题 `18px / 28px / 500`；分组标题 `13px / 22px / 500`；分组到卡片 `gap: 10px`。
- 设置卡片使用官方语义 token：`--dsw-alias-settings-card-fill`、`--dsw-alias-settings-card-stroke`、`--dsw-radius-xl` 和 0.5px 描边；不要在页面里另起一套白底、边框、颜色。
- 服务商网格使用容器响应式列数：`grid-template-columns: repeat(auto-fill, minmax(220px, 1fr))`。当前设置面板宽度约 564px 时是两列；只有可用宽度足够（约 700px）才出现三列，不能按视口宽度断点硬切三列。
- 网格 gap 12px。用户说的「卡片上下间距」是卡片自身上下内边距：当前上下 12px、左右 12px，顶部 Logo 不能贴边；卡片内部标题/描述/分隔线使用更紧的 6px gap，不要用固定 `min-height` 拉高卡片。
- 服务商卡片纵向要紧凑：左右 `12px`，上下 `6px`，内部纵向 `gap: 8px`，分隔线后的 footer `padding-top: 6px`；不要设置过大的固定最小高度，也不要在文字两行时上下留明显空白。
- 服务商图标 28px，容器不要用 `overflow-hidden` 裁切，也不要用会撑高行盒的额外 inline 包装。`@lobehub/icons` 有 `Color` 组件时用彩色版，其余用 Mono。
- 详情页按 LobeHub 布局裸放在设置页面上，不要再用卡片把 ProviderConfig + ModelList 整体包起来；两段之间 24px。字段标题 `12px / 18px / 500`，说明 `12px / 18px`，控件与说明之间 `6px`。不要引入 LobeHub 自己的字体体系或颜色。
- 模型编辑 Modal 官方默认宽 380px，表单内容必须显式设 `width:min(560px,100%)`；`Modal` 的 `contentClassName` 作用在包含 header 的整个内容列上，所以字段间距用 children 内部一层 `flex flex-col gap:14px`，不要塞进 `contentClassName`。
- 用官方默认控件高度，不额外用 `h-8` 等样式压扁已使用官方组件的按钮。
- 模型行左右 padding 都是 12px，右侧 switch 不能贴边。

## 验收

- 在真实隔离 DSH 实例里打开 `设置 → 服务商`，同时对照官方 `设置 → 通用设置` 截图/计算样式检查标题、分组、卡片、间距。
- 检查 1440px 浏览器与设置栏较窄时的列数变化、图标完整性和文字裁切。
- 任何新增页面、对话框、表单、模型行都继续遵守这些约束，不因是次要流程而自制一套控件。

## Additional standing rules (round 4)

- Model ability labels are icons with hover tooltips, not text chips: Lucide icons from Iconify (`eye`, `brain`, `wrench`, `image`, `video`, `audio-lines`, `paperclip`, `search`), wrapped in the official `Tooltip`. Keep the icon row tight (4px gap).
- OAuth providers (`chatgpt`, `githubcopilot`, `supergrok`) must not show an API-key form. They show the OAuth panel and use DSH's authorization seam; their routes map to the corresponding native pi-ai catalog route (`openai-codex`, `github-copilot`, `xai`) because only those inherit pi-ai's OAuth implementation. Never invent tokens or show a fake login.
- Removing helper copy is intentional: do not re-add the DSH credentials note or the "chat models appear..." line on the service provider detail.
- Connectivity check control and its selector sit on the right side of the row, with title/description on the left (same pattern as official setting rows).
- The header's create-provider entry opens the LobeHub-layout provider form (id, name, description, logo, sdk, base URL, optional API key) using the official Modal.

## Toast 与字段错误

- 所有成功、失败、状态类提示都走官方 `@deepseek-ai/dsh-client-ui-primitives` 的 `Toast`（由 `src/client/ui/toast.tsx` 的 `ToastHost` / `useToast` 统一渲染），不要把提示框塞回页面 DOM。
- 表单字段级校验用对应字段的辅助文字：错误时该 hint 变为错误色（例如创建自定义服务商时，只有非法 Base URL 的 `必须包含 http(s)://` 变红），不要再在表单顶部放全局红框。
- 破坏性操作的确认文字/按钮与结构性的空状态、加载失败重试控件不属于 toast。
- 模型能力图标使用统一 20px 的官方 `Tag` 方框（仅图标 + Tooltip），间距 2px；能力图标组与类型/上下文信息之间用 8px gap。
