# 第三方来源与更新

## LobeHub 同步基线

本地提取数据对应 [上游提交 93383707733ffaa22c06ea45fe5288c7cd188776](https://github.com/lobehub/lobehub/tree/93383707733ffaa22c06ea45fe5288c7cd188776)。npm 依赖独立发布，版本以锁文件为准，不假定它们对应同一提交。

| 内容 | 当前来源 | 更新方式 |
| --- | --- | --- |
| 服务商和模型 | `model-bank@1.0.20261217035847` | 运行时读取，更新依赖并检查 `src/catalog/snapshot.ts` 的过滤及默认开关 |
| 服务商和模型图标 | `@lobehub/icons@6.21.0` | 对照 `src/client/ui/provider-icons.tsx` 和 `src/client/ui/model-icons.ts`，只导入所需的 `Mono` 或 `Color` 组件 |
| 中英文文案 | `src/catalog/lobehub-labels.json`、`src/catalog/lobehub-provider-descriptions.json` | 手动比对上游变更，保留插值字段和服务商 ID |
| 默认接口地址 | `src/catalog/lobehub-runtime.json` | 由 `scripts/build-runtime.ts` 从上游 `packages/model-runtime/src` 提取，并用已安装的 pi-ai 目录补全 |

### 同步步骤

1. 将上游源码放在 `../lobehub` 或设置 `LOBEHUB_SOURCE`。确认工作树干净，记录目标提交，比较上次基线到目标提交的变化。

   ```bash
   upstream="${LOBEHUB_SOURCE:-../lobehub}"
   git -C "$upstream" status --short
   git -C "$upstream" rev-parse HEAD
   git -C "$upstream" diff --stat 93383707733ffaa22c06ea45fe5288c7cd188776 HEAD
   ```

2. 按需更新 npm 依赖及锁文件，分别核对文案和图标。`pnpm run catalog:runtime` **只生成接口地址映射**，不会同步其余内容。检查输出的 `mapped` 和 `withBaseURL`，逐项审查域名、协议、路径及缺失项；不要用空映射覆盖有效配置。
3. 核对 `src/lib/lobehub-adapters.ts` 中的协议和地址覆盖。确认新配置仍只默认启用 NearToken、DeepSeek，既有显式开关不变。按实际可见数量更新首页徽章、简介和截图。
4. 按[测试协议](./docs/specs/testing.md)验证搜索、模型注册和语音选择。通过后更新本页对应的版本、提交链接、比较命令及许可信息；若只更新一个来源，不推进其他来源的基线。

## 其他来源

- [Lucide / Iconify](https://icones.js.org/collection/lucide)：模型能力图标，ISC 许可，SVG 路径位于 `src/client/ui/ability-icons.tsx`。
- DeepSeek Harness：由宿主提供界面组件、主题、pi-ai、授权和凭据服务。

## @lobehub/icons

MIT License

Copyright (c) 2023 LobeHub

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
