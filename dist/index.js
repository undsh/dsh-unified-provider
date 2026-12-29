import { defineWebServer } from "dsh-h3";
import { getServerContext } from "dsh-h3/utils";
import { HTTPError, defineEventHandler, readBody } from "h3";
import { LOBE_DEFAULT_MODEL_LIST } from "model-bank";
import { getDefaultModelProviderList } from "model-bank/modelProviders";
import { isDeepStrictEqual } from "node:util";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { homedir } from "node:os";
import { Buffer } from "node:buffer";
// src/utils/provider-headers.ts
const reserved = /* @__PURE__ */ new Set([
	"__proto__",
	"prototype",
	"constructor",
	"host",
	"origin",
	"referer",
	"user-agent",
	"accept",
	"accept-encoding",
	"connection",
	"keep-alive",
	"upgrade",
	"te",
	"trailer",
	"transfer-encoding",
	"expect",
	"via",
	"forwarded",
	"x-real-ip",
	"x-http-method",
	"x-http-method-override",
	"x-method-override",
	"anthropic-version"
]);
function allowed(name, value) {
	const key = name.toLowerCase();
	return /^[\w!#$%&'*+.^`|~-]{1,128}$/u.test(name) && !reserved.has(key) && !/^(?:proxy|sec|content|x-forwarded|x-original|x-rewrite|x-dsh)-/u.test(key) && !/auth|cookie|credential|token|secret|password|signature|session|key/u.test(key) && typeof value === "string" && /^[\x20-\x7E]{1,2048}$/u.test(value) && value.trim().length > 0 && !/\b(?:bearer|basic)\s+|\bsk-|\bgh[pousr]_|\beyJ[\w-]+\.|\$\{|(?:api[-_]?key|password|token|secret)=/iu.test(value);
}
var ProviderHeaderError = class extends Error {};
function normalizeProviderHeaders(input) {
	if (input === null || typeof input !== "object" || Array.isArray(input) || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) throw new ProviderHeaderError("请求头必须是键值对象");
	const entries = Object.entries(input);
	if (entries.length > 32) throw new ProviderHeaderError("请求头最多 32 项");
	const names = /* @__PURE__ */ new Set();
	const headers = {};
	for (const [name, value] of entries) {
		if (!allowed(name, value)) throw new ProviderHeaderError("请求头无效，不能包含凭据、保留字段、空值或非可打印 ASCII 字符");
		const key = name.toLowerCase();
		if (names.has(key)) throw new ProviderHeaderError("请求头名称不能重复（不区分大小写）");
		names.add(key);
		headers[name] = value.trim();
	}
	return headers;
}
function publicProviderHeaders(input) {
	if (input === null || typeof input !== "object" || Array.isArray(input)) return {};
	const entries = Object.entries(input);
	const names = entries.map(([name]) => name.toLowerCase());
	if (entries.length > 32 || new Set(names).size !== names.length) return {};
	return Object.fromEntries(entries.filter(([name, value]) => allowed(name, value)));
}
function hasProtectedHeaders(headers) {
	return headers != null && Object.keys(headers).length > Object.keys(publicProviderHeaders(headers)).length;
}
// src/catalog/lobehub-labels.json
var lobehub_labels_default = {
	zh: {
		"azure.azureApiVersion.desc": "Azure 的 API 版本，遵循 YYYY-MM-DD 格式，查阅[最新版本](https://learn.microsoft.com/zh-cn/azure/ai-services/openai/reference#chat-completions)",
		"azure.azureApiVersion.fetch": "获取列表",
		"azure.azureApiVersion.title": "Azure API Version",
		"azure.empty": "请输入模型 ID 添加第一个模型",
		"azure.endpoint.desc": "从 Azure 门户检查资源时，可在“密钥和终结点”部分中找到此值。也支持 Azure OpenAI Responses API 路径形式的终结点。",
		"azure.endpoint.placeholder": "https://your-resource.cognitiveservices.azure.com/openai/responses",
		"azure.endpoint.title": "Azure API 地址",
		"azure.modelListPlaceholder": "请选择或添加你部署的 OpenAI 模型",
		"azure.title": "Azure OpenAI",
		"azure.token.desc": "从 Azure 门户检查资源时，可在“密钥和终结点”部分中找到此值。 可以使用 KEY1 或 KEY2",
		"azure.token.placeholder": "Azure API Key",
		"azure.token.title": "API Key",
		"azureai.azureApiVersion.desc": "Azure 的 API 版本，遵循 YYYY-MM-DD 格式，查阅[最新版本](https://learn.microsoft.com/zh-cn/azure/ai-services/openai/reference#chat-completions)",
		"azureai.azureApiVersion.fetch": "获取列表",
		"azureai.azureApiVersion.title": "Azure API Version",
		"azureai.endpoint.desc": "从 Azure AI 项目概述找到 Azure AI 模型推理终结点",
		"azureai.endpoint.placeholder": "https://ai-userxxxxxxxxxx.services.ai.azure.com/models",
		"azureai.endpoint.title": "Azure AI 终结点",
		"azureai.title": "Azure OpenAI",
		"azureai.token.desc": "从 Azure AI 项目概述找到 API 密钥",
		"azureai.token.placeholder": "Azure 密钥",
		"azureai.token.title": "密钥",
		"bedrock.accessKeyId.desc": "填入 AWS Access Key Id",
		"bedrock.accessKeyId.placeholder": "AWS Access Key Id",
		"bedrock.accessKeyId.title": "AWS Access Key Id",
		"bedrock.apiKey.desc": "输入 Amazon Bedrock API 密钥。生产环境建议使用短期 API 密钥。",
		"bedrock.apiKey.placeholder": "Amazon Bedrock API 密钥",
		"bedrock.apiKey.title": "API 密钥",
		"bedrock.authMode.desc": "选择请求 Amazon Bedrock 时使用的鉴权方式",
		"bedrock.authMode.options.apiKey": "API 密钥",
		"bedrock.authMode.options.awsCredentials": "AWS 凭证",
		"bedrock.authMode.title": "鉴权方式",
		"bedrock.checker.desc": "测试 Bedrock 鉴权信息是否填写正确",
		"bedrock.region.desc": "填入 AWS Region",
		"bedrock.region.placeholder": "AWS Region",
		"bedrock.region.title": "AWS Region",
		"bedrock.secretAccessKey.desc": "填入 AWS Secret Access Key",
		"bedrock.secretAccessKey.placeholder": "AWS Secret Access Key",
		"bedrock.secretAccessKey.title": "AWS Secret Access Key",
		"bedrock.sessionToken.desc": "如果你正在使用 AWS SSO/STS，请输入你的 AWS Session Token",
		"bedrock.sessionToken.placeholder": "AWS Session Token",
		"bedrock.sessionToken.title": "AWS Session Token (可选)",
		"bedrock.title": "Bedrock",
		"bedrock.unlock.customRegion": "自定义服务区域",
		"bedrock.unlock.customSessionToken": "自定义 Session Token",
		"bedrock.unlock.description": "输入你的 Amazon Bedrock API 密钥或 AWS 凭证即可开始会话。应用不会记录你的鉴权配置",
		"bedrock.unlock.imageGenerationDescription": "输入你的 Amazon Bedrock API 密钥或 AWS 凭证即可开始生成。应用不会记录你的鉴权配置",
		"bedrock.unlock.title": "使用自定义 Bedrock 鉴权信息",
		"cloudflare.apiKey.desc": "请填写 Cloudflare API Key",
		"cloudflare.apiKey.placeholder": "Cloudflare API Key",
		"cloudflare.apiKey.title": "Cloudflare API Key",
		"cloudflare.baseURLOrAccountID.desc": "填入 Cloudflare 账户 ID 或 自定义 API 地址",
		"cloudflare.baseURLOrAccountID.placeholder": "Cloudflare Account ID / custom API URL",
		"cloudflare.baseURLOrAccountID.title": "Cloudflare 账户 ID / API 地址",
		"comfyui.apiKey.desc": "Bearer Token 认证所需的 API 密钥",
		"comfyui.apiKey.placeholder": "请输入 API 密钥",
		"comfyui.apiKey.required": "请输入 API 密钥",
		"comfyui.apiKey.title": "API 密钥",
		"comfyui.authType.desc": "选择与 ComfyUI 服务器的认证方式",
		"comfyui.authType.options.basic": "账号/密码",
		"comfyui.authType.options.bearer": "Bearer (API 密钥)",
		"comfyui.authType.options.custom": "自定义请求头",
		"comfyui.authType.options.none": "无需认证",
		"comfyui.authType.placeholder": "请选择认证类型",
		"comfyui.authType.title": "认证类型",
		"comfyui.baseURL.desc": "ComfyUI 网页访问地址",
		"comfyui.baseURL.placeholder": "http://127.0.0.1:8000",
		"comfyui.baseURL.required": "请输入 ComfyUI 服务地址",
		"comfyui.baseURL.title": "ComfyUI 服务地址",
		"comfyui.checker.desc": "测试连接是否正确配置",
		"comfyui.checker.title": "连通性检查",
		"comfyui.customHeaders.addButton": "添加请求头",
		"comfyui.customHeaders.deleteTooltip": "删除此请求头",
		"comfyui.customHeaders.desc": "自定义认证方式所需的请求头，格式为键值对",
		"comfyui.customHeaders.duplicateKeyError": "请求头键名不能重复",
		"comfyui.customHeaders.keyPlaceholder": "键名",
		"comfyui.customHeaders.required": "请输入自定义请求头",
		"comfyui.customHeaders.title": "自定义请求头",
		"comfyui.customHeaders.valuePlaceholder": "值",
		"comfyui.password.desc": "基本认证所需的密码",
		"comfyui.password.placeholder": "请输入密码",
		"comfyui.password.required": "请输入密码",
		"comfyui.password.title": "密码",
		"comfyui.title": "ComfyUI",
		"comfyui.username.desc": "基本认证所需的用户名",
		"comfyui.username.placeholder": "请输入用户名",
		"comfyui.username.required": "请输入用户名",
		"comfyui.username.title": "用户名",
		"createNewAiProvider.apiKey.placeholder": "请填写你的 API Key",
		"createNewAiProvider.apiKey.title": "API Key",
		"createNewAiProvider.basicTitle": "基本信息",
		"createNewAiProvider.configTitle": "配置信息",
		"createNewAiProvider.confirm": "新建",
		"createNewAiProvider.createSuccess": "新建成功",
		"createNewAiProvider.description.placeholder": "服务商简介（选填）",
		"createNewAiProvider.description.title": "服务商简介",
		"createNewAiProvider.id.desc": "作为服务商唯一标识，创建后将不可修改",
		"createNewAiProvider.id.duplicate": "服务商 ID 已存在",
		"createNewAiProvider.id.format": "只能包含数字、小写字母、连字符（-）和下划线（_）",
		"createNewAiProvider.id.placeholder": "例如 openai、gemini 等",
		"createNewAiProvider.id.required": "请填写服务商 ID",
		"createNewAiProvider.id.title": "服务商 ID",
		"createNewAiProvider.logo.placeholder": "https://example.com/logo.png",
		"createNewAiProvider.logo.required": "请上传正确的服务商 Logo",
		"createNewAiProvider.logo.title": "服务商 Logo",
		"createNewAiProvider.name.placeholder": "请输入服务商的展示名称",
		"createNewAiProvider.name.required": "请填写服务商名称",
		"createNewAiProvider.name.title": "服务商名称",
		"createNewAiProvider.proxyUrl.placeholder": "https://your-proxy-url.com/v1",
		"createNewAiProvider.proxyUrl.required": "请填写代理地址",
		"createNewAiProvider.proxyUrl.title": "代理地址",
		"createNewAiProvider.sdkType.placeholder": "openai/anthropic/azureai/ollama/…",
		"createNewAiProvider.sdkType.required": "请选择 SDK 类型",
		"createNewAiProvider.sdkType.title": "请求格式",
		"createNewAiProvider.title": "创建自定义 AI 服务商",
		"doubaospeech.accessToken.desc": "仅旧版语音控制台：与 App ID 配套的 Access Token。使用 API Key 时留空",
		"doubaospeech.accessToken.placeholder": "Access Token",
		"doubaospeech.accessToken.title": "Access Token（旧版控制台）",
		"doubaospeech.apiKey.desc": "火山引擎新版语音控制台「API Key 管理」中的 API Key。推荐使用，填写后优先于 App ID + Access Token",
		"doubaospeech.apiKey.placeholder": "豆包语音 API Key",
		"doubaospeech.apiKey.title": "API Key",
		"doubaospeech.appId.desc": "仅旧版语音控制台：应用的 App ID，需与 Access Token 一起填写",
		"doubaospeech.appId.placeholder": "App ID",
		"doubaospeech.appId.title": "App ID（旧版控制台）",
		"github.personalAccessToken.desc": "填入你的 Github PAT，点击 [这里](https://github.com/settings/tokens) 创建",
		"github.personalAccessToken.placeholder": "ghp_xxxxxx",
		"github.personalAccessToken.title": "Github PAT",
		"huggingface.accessToken.desc": "填入你的 HuggingFace Token，点击 [这里](https://huggingface.co/settings/tokens) 创建",
		"huggingface.accessToken.placeholder": "hf_xxxxxxxxx",
		"huggingface.accessToken.title": "HuggingFace Token",
		"list.title.custom": "未启用自定义服务商",
		"list.title.disabled": "未启用服务商",
		"list.title.enabled": "已启用服务商",
		"menu.addCustomProvider": "添加自定义服务商",
		"menu.all": "全部",
		"menu.list.custom": "自定义未启用",
		"menu.list.disabled": "未启用",
		"menu.list.disabledActions.sort": "排序方式",
		"menu.list.disabledActions.sortAlphabetical": "按字母排序",
		"menu.list.disabledActions.sortAlphabeticalDesc": "按字母倒序排序",
		"menu.list.disabledActions.sortDefault": "默认排序",
		"menu.list.enabled": "已启用",
		"menu.notFound": "未找到搜索结果",
		"menu.searchProviders": "搜索服务商…",
		"menu.sort": "自定义排序",
		"newapi.apiKey.desc": "New API 平台提供的 API 密钥",
		"newapi.apiKey.placeholder": "New API API 密钥",
		"newapi.apiKey.required": "API 密钥是必需的",
		"newapi.apiKey.title": "API 密钥",
		"newapi.apiUrl.desc": "New API 服务的 API 地址，大部分时候不要带 /v1",
		"newapi.apiUrl.title": "API 地址",
		"newapi.enabled.title": "启用 New API",
		"newapi.models.batchSelect": "批量选择模型 ({{count}} 个)",
		"newapi.models.fetch": "获取模型列表",
		"newapi.models.selected": "已选择的模型",
		"newapi.models.title": "可用模型",
		"newapi.title": "New API",
		"ollama.checker.desc": "测试代理地址是否正确填写",
		"ollama.checker.title": "连通性检查",
		"ollama.customModelName.desc": "增加自定义模型，多个模型使用逗号（,）隔开",
		"ollama.customModelName.placeholder": "vicuna,llava,codellama,llama2:13b-text",
		"ollama.customModelName.title": "自定义模型名称",
		"ollama.download.desc": "Ollama 正在下载该模型，请尽量不要关闭本页面。重新下载时将会中断处继续",
		"ollama.download.failed": "下载遇到了问题。你可以检查网络或 Ollama 设置后重试；也可以稍后再试",
		"ollama.download.remainingTime": "剩余时间",
		"ollama.download.speed": "下载速度",
		"ollama.download.title": "正在下载模型 {{model}} ",
		"ollama.endpoint.desc": "必须包含http(s)://，本地未额外指定可留空",
		"ollama.endpoint.title": "Ollama 服务地址",
		"ollama.title": "Ollama",
		"ollama.unlock.cancel": "取消下载",
		"ollama.unlock.confirm": "下载",
		"ollama.unlock.description": "输入你的 Ollama 模型标签，完成即可继续会话",
		"ollama.unlock.downloaded": "{{completed}} / {{total}}",
		"ollama.unlock.starting": "开始下载…",
		"ollama.unlock.title": "下载指定的 Ollama 模型",
		"providerModels.batchSelect.selected": "已选择 {{count}} 个模型",
		"providerModels.batchSelect.title": "批量选择",
		"providerModels.config.aesGcm": "你的密钥与代理地址等将使用 <1>AES-GCM</1> 加密算法进行加密",
		"providerModels.config.apiKey.desc": "请填写你的 {{name}} API Key",
		"providerModels.config.apiKey.descWithUrl": "请填写你的 {{name}} API Key，<3>点此获取</3>",
		"providerModels.config.apiKey.placeholder": "{{name}} API Key",
		"providerModels.config.apiKey.title": "API Key",
		"providerModels.config.baseURL.desc": "必须包含 http(s)://",
		"providerModels.config.baseURL.invalid": "请输入合法的 URL",
		"providerModels.config.baseURL.placeholder": "https://your-proxy-url.com/v1",
		"providerModels.config.baseURL.title": "API 代理地址",
		"providerModels.config.builtinNotice": "内置服务商不可从列表中移除，不使用时将其禁用即可。",
		"providerModels.config.checker.button": "检查",
		"providerModels.config.checker.desc": "测试 Api Key 与代理地址是否正确填写",
		"providerModels.config.checker.pass": "检查通过",
		"providerModels.config.checker.title": "连通性检查",
		"providerModels.config.fetchOnClient.desc": "客户端请求模式将从浏览器直接发起会话请求，可提升响应速度",
		"providerModels.config.fetchOnClient.title": "使用客户端请求模式",
		"providerModels.config.helpDoc": "配置教程",
		"providerModels.config.oauth.authError": "授权失败，请重试。",
		"providerModels.config.oauth.authorized": "已授权",
		"providerModels.config.oauth.authorizedDesc": "你已连接到 {{name}}。点击断开连接。",
		"providerModels.config.oauth.cancel": "取消",
		"providerModels.config.oauth.codeExpired": "授权码已过期，请重试。",
		"providerModels.config.oauth.connect": "连接",
		"providerModels.config.oauth.connectDesc": "点击通过浏览器授权，无需 API Key。",
		"providerModels.config.oauth.connected": "已连接",
		"providerModels.config.oauth.connecting": "连接中...",
		"providerModels.config.oauth.copyCode": "复制验证码",
		"providerModels.config.oauth.denied": "授权被拒绝，请重试。",
		"providerModels.config.oauth.desc": "通过你的 {{name}} 账号授权，使用你的订阅访问模型。",
		"providerModels.config.oauth.disconnect": "断开连接",
		"providerModels.config.oauth.disconnectConfirm": "确定要断开连接吗？你需要重新授权才能使用此服务商。",
		"providerModels.config.oauth.enterCode": "请在授权页面输入下面的验证码。如果页面没有自动打开，请访问：",
		"providerModels.config.oauth.polling": "等待授权中...",
		"providerModels.config.oauth.retry": "重试",
		"providerModels.config.oauth.title": "OAuth 授权",
		"providerModels.config.responsesApi.desc": "采用 OpenAI 新一代请求格式规范，解锁思维链等进阶特性 (仅 OpenAI 模型支持)",
		"providerModels.config.responsesApi.title": "使用 Responses API 规范",
		"providerModels.config.waitingForMore": "更多模型正在 <1>计划接入</1> 中，敬请期待",
		"providerModels.createNew.title": "创建自定义 AI 模型",
		"providerModels.item.config": "配置模型",
		"providerModels.item.customModelCards.addNew": "创建并添加 {{id}} 模型",
		"providerModels.item.customModelCards.confirmDelete": "即将删除该自定义模型，删除后将不可恢复，请谨慎操作。",
		"providerModels.item.delete.confirm": "确认删除模型 {{displayName}}？",
		"providerModels.item.delete.success": "删除成功",
		"providerModels.item.delete.title": "删除模型",
		"providerModels.item.modelConfig.azureDeployName.extra": "在 Azure OpenAI 中实际请求的字段",
		"providerModels.item.modelConfig.azureDeployName.placeholder": "请输入 Azure 中的模型部署名称",
		"providerModels.item.modelConfig.azureDeployName.title": "模型部署名称",
		"providerModels.item.modelConfig.deployName.extra": "发送请求时会将该字段作为模型 ID",
		"providerModels.item.modelConfig.deployName.placeholder": "请输入模型实际部署的名称或 id",
		"providerModels.item.modelConfig.deployName.title": "模型部署名称",
		"providerModels.item.modelConfig.displayName.placeholder": "请输入模型的展示名称，例如 ChatGPT、GPT-4 等",
		"providerModels.item.modelConfig.displayName.title": "模型展示名称",
		"providerModels.item.modelConfig.extendParams.extra": "选择模型支持的扩展参数。将鼠标悬停在选项上可预览控制项。配置错误可能导致请求失败。",
		"providerModels.item.modelConfig.extendParams.options.disableContextCaching.hint": "适用于 Claude 模型；可降低成本并加快响应速度。",
		"providerModels.item.modelConfig.extendParams.options.enableAdaptiveThinking.hint": "适用于 Claude Opus 4.6；切换自适应思维的开启或关闭。",
		"providerModels.item.modelConfig.extendParams.options.enableReasoning.hint": "适用于 Claude、DeepSeek 及其他推理模型；可启用更深层次的思考能力。",
		"providerModels.item.modelConfig.extendParams.options.imageAspectRatio.hint": "适用于 Gemini 图像生成模型；控制生成图像的宽高比。",
		"providerModels.item.modelConfig.extendParams.options.imageAspectRatio2.hint": "适用于 Nano Banana 2；控制生成图像的宽高比（支持超宽 1:4、4:1、1:8、8:1）。",
		"providerModels.item.modelConfig.extendParams.options.imageResolution.hint": "适用于 Gemini 3 图像生成模型；控制生成图像的分辨率。",
		"providerModels.item.modelConfig.extendParams.options.imageResolution2.hint": "适用于 Gemini 3.1 Flash Image 模型；控制生成图像的分辨率（支持 512px）。",
		"providerModels.item.modelConfig.extendParams.options.preserveThinking.hint": "适用于 Qwen3.6 Plus、GLM-5 和 GLM-4.7；将历史助手推理发送回模型上下文（preserve_thinking / clear_thinking=false）。",
		"providerModels.item.modelConfig.extendParams.options.reasoningBudgetToken.hint": "适用于 Claude、Qwen3 等模型；控制用于推理的 Token 预算。",
		"providerModels.item.modelConfig.extendParams.options.reasoningBudgetToken32k.hint": "适用于GLM-5和GLM-4.7；控制推理的令牌预算（最大32k）。",
		"providerModels.item.modelConfig.extendParams.options.reasoningBudgetToken80k.hint": "适用于Qwen3系列；控制推理的令牌预算（最大80k）。",
		"providerModels.item.modelConfig.extendParams.options.reasoningMode.hint": "适用于 GPT-5.6 Responses API；在标准和专业推理模式之间切换。",
		"providerModels.item.modelConfig.extendParams.options.textVerbosity.hint": "适用于 GPT-5+ 系列；控制输出内容的详尽程度。",
		"providerModels.item.modelConfig.extendParams.options.thinking.hint": "适用于部分豆包模型；允许模型自行决定是否进行深度思考。",
		"providerModels.item.modelConfig.extendParams.options.thinkingBudget.hint": "适用于 Gemini 系列；控制思考预算。",
		"providerModels.item.modelConfig.extendParams.options.urlContext.hint": "适用于 Gemini 系列；支持提供 URL 上下文。",
		"providerModels.item.modelConfig.extendParams.placeholder": "选择要启用的扩展参数",
		"providerModels.item.modelConfig.extendParams.previewFallback": "无法预览",
		"providerModels.item.modelConfig.extendParams.title": "扩展参数",
		"providerModels.item.modelConfig.files.extra": "当前文件上传实现仅为一种 Hack 方案，仅限自行尝试。完整文件上传能力请等待后续实现",
		"providerModels.item.modelConfig.files.title": "支持文件上传",
		"providerModels.item.modelConfig.functionCall.extra": "此配置将仅开启模型使用工具的能力，进而可以为模型添加工具。但是否支持真正使用工具完全取决于模型本身，请自行测试其可用性",
		"providerModels.item.modelConfig.functionCall.title": "支持工具调用",
		"providerModels.item.modelConfig.id.duplicate": "该模型 ID 已存在，请换一个模型 ID。",
		"providerModels.item.modelConfig.id.extra": "创建后不可修改，调用 AI 时将作为模型 id 使用",
		"providerModels.item.modelConfig.id.placeholder": "请输入模型 id，例如 gpt-4o 或 claude-3.5-sonnet",
		"providerModels.item.modelConfig.id.title": "模型 ID",
		"providerModels.item.modelConfig.imageOutput.extra": "此配置将仅开启模型生成图片的能力，具体效果完全取决于模型本身，请自行测试该模型是否具备可用的图片生成能力",
		"providerModels.item.modelConfig.imageOutput.title": "支持图片生成",
		"providerModels.item.modelConfig.modalTitle": "自定义模型配置",
		"providerModels.item.modelConfig.reasoning.extra": "此配置将仅开启模型深度思考的能力，具体效果完全取决于模型本身，请自行测试该模型是否具备可用的深度思考能力",
		"providerModels.item.modelConfig.reasoning.title": "支持深度思考",
		"providerModels.item.modelConfig.reasoningEffort.controlsThinking": "推理强度同时控制思考开关：选择关闭时禁用思考，其他档位开启思考",
		"providerModels.item.modelConfig.reasoningEffort.default": "默认档位",
		"providerModels.item.modelConfig.reasoningEffort.defaultPlaceholder": "未设置：沿用其他渠道的同名模型，没有则取中档",
		"providerModels.item.modelConfig.reasoningEffort.extra": "勾选该模型支持的推理强度档位。用户未选择时发送默认档位。全部不勾选时沿用其他渠道同名模型的档位；都没有声明时不显示推理强度。",
		"providerModels.item.modelConfig.reasoningEffort.title": "推理强度",
		"providerModels.item.modelConfig.search.extra": "此配置将仅开启模型内置搜索引擎的联网搜索能力，是否支持内置搜索引擎取决于模型本身，请自行测试该模型的内置搜索引擎能力可用性",
		"providerModels.item.modelConfig.search.title": "支持联网搜索",
		"providerModels.item.modelConfig.tokens.extra": "设置模型支持的最大 Token 数",
		"providerModels.item.modelConfig.tokens.title": "最大上下文窗口",
		"providerModels.item.modelConfig.tokens.unlimited": "无限制",
		"providerModels.item.modelConfig.ttsVoice.extra": "语音合成请求未指定音色时使用。留空则使用模型默认音色。",
		"providerModels.item.modelConfig.ttsVoice.placeholder": "模型默认（{{voice}}）",
		"providerModels.item.modelConfig.ttsVoice.placeholderCustom": "输入音色 ID",
		"providerModels.item.modelConfig.ttsVoice.title": "默认音色",
		"providerModels.item.modelConfig.type.extra": "不同模型类型拥有差异化的使用场景与能力",
		"providerModels.item.modelConfig.type.options.asr": "语音转文本",
		"providerModels.item.modelConfig.type.options.chat": "对话",
		"providerModels.item.modelConfig.type.options.decision": "决策",
		"providerModels.item.modelConfig.type.options.embedding": "向量化",
		"providerModels.item.modelConfig.type.options.image": "图片生成",
		"providerModels.item.modelConfig.type.options.realtime": "实时对话",
		"providerModels.item.modelConfig.type.options.text2music": "文本转音乐",
		"providerModels.item.modelConfig.type.options.tts": "语音合成",
		"providerModels.item.modelConfig.type.options.video": "视频生成",
		"providerModels.item.modelConfig.type.placeholder": "请选择模型类型",
		"providerModels.item.modelConfig.type.title": "模型类型",
		"providerModels.item.modelConfig.video.extra": "此配置将仅开启应用中的视频识别配置，是否支持识别完全取决于模型本身，请自行测试该模型的视频识别能力可用性",
		"providerModels.item.modelConfig.video.title": "支持视频识别",
		"providerModels.item.modelConfig.vision.extra": "此配置将仅开启应用中的图片上传配置，是否支持识别完全取决于模型本身，请自行测试该模型的视觉识别能力可用性",
		"providerModels.item.modelConfig.vision.title": "支持视觉识别",
		"providerModels.item.pricing.audioOutputTokens": "音频输出 ${{amount}}/M",
		"providerModels.item.pricing.image": "${{amount}}/图片",
		"providerModels.item.pricing.inputCharts": "${{amount}}/M 字符",
		"providerModels.item.pricing.inputMinutes": "${{amount}}/分钟",
		"providerModels.item.pricing.inputTokens": "输入 ${{amount}}/M",
		"providerModels.item.pricing.outputTokens": "输出 ${{amount}}/M",
		"providerModels.item.pricing.second": "${{amount}}/秒",
		"providerModels.item.pricing.song": "${{amount}}/首",
		"providerModels.item.releasedAt": "发布于{{releasedAt}}",
		"providerModels.list.addNew": "添加模型",
		"providerModels.list.disabled": "未启用",
		"providerModels.list.disabledActions.showMore": "显示全部",
		"providerModels.list.disabledActions.sort": "排序方式",
		"providerModels.list.disabledActions.sortAlphabetical": "按字母排序",
		"providerModels.list.disabledActions.sortAlphabeticalDesc": "按字母倒序排序",
		"providerModels.list.disabledActions.sortDefault": "默认排序",
		"providerModels.list.disabledActions.sortReleasedAt": "按最早发布时间排序",
		"providerModels.list.disabledActions.sortReleasedAtDesc": "按最新发布时间排序",
		"providerModels.list.empty.desc": "请创建自定义模型或拉取模型后开始使用吧",
		"providerModels.list.empty.title": "暂无可用模型",
		"providerModels.list.enabled": "已启用",
		"providerModels.list.enabledActions.disableAll": "全部禁用",
		"providerModels.list.enabledActions.enableAll": "全部启用",
		"providerModels.list.enabledActions.sort": "自定义模型排序",
		"providerModels.list.enabledEmpty": "还没有启用模型。先从下方列表挑一个启用，之后随时可以调整",
		"providerModels.list.fetcher.clear": "清除获取的模型",
		"providerModels.list.fetcher.duplicatesRemoved": "已移除 {{count}} 条重复模型：{{ids}}",
		"providerModels.list.fetcher.duplicatesRemovedWithMore": "已移除 {{count}} 条重复模型：{{ids}}（另有 {{remainingCount}} 个重复 ID）",
		"providerModels.list.fetcher.error": "获取模型列表失败：{{message}}",
		"providerModels.list.fetcher.errorFallback": "未知错误",
		"providerModels.list.fetcher.fetch": "获取模型列表",
		"providerModels.list.fetcher.fetching": "正在获取模型列表…",
		"providerModels.list.fetcher.latestTime": "上次更新时间：{{time}}",
		"providerModels.list.fetcher.noLatestTime": "暂未获取列表",
		"providerModels.list.noModelsInCategory": "该分类下暂无启用的模型",
		"providerModels.list.resetAll.conform": "确认重置当前模型的所有修改？重置后当前模型列表将会回到默认状态",
		"providerModels.list.resetAll.success": "重置成功",
		"providerModels.list.resetAll.title": "重置所有修改",
		"providerModels.list.search": "搜索模型…",
		"providerModels.list.searchResult": "搜索到 {{count}} 个模型",
		"providerModels.list.title": "模型列表",
		"providerModels.searchNotFound": "未找到搜索结果",
		"providerModels.tabs.all": "全部",
		"providerModels.tabs.asr": "ASR",
		"providerModels.tabs.chat": "对话",
		"providerModels.tabs.decision": "决策",
		"providerModels.tabs.embedding": "向量化",
		"providerModels.tabs.image": "图片",
		"providerModels.tabs.text2music": "音乐",
		"providerModels.tabs.tts": "TTS",
		"providerModels.tabs.video": "视频",
		"sortModal.success": "排序更新成功",
		"sortModal.title": "自定义排序",
		"sortModal.update": "更新",
		"unsloth.checker.guidance": "浏览器网络错误请检查 Studio 是否通过 CORS 允许当前页面访问；认证错误请填写真实的 Studio API 密钥，终端无密钥访问成功不代表浏览器也能访问。",
		"unsloth.checker.setupGuide": "Unsloth 连接配置指南",
		"updateAiProvider.confirmDelete": "删除该 AI 服务商？",
		"updateAiProvider.confirmDeleteDescription": "删除后将无法找回。",
		"updateAiProvider.deleteSuccess": "删除成功",
		"updateAiProvider.tooltip": "更新服务商基础配置",
		"updateAiProvider.updateSuccess": "更新成功",
		"updateCustomAiProvider.title": "更新自定义 AI 服务商配置",
		"vertexai.apiKey.desc": "填入你的 Vertex Ai Keys",
		"vertexai.apiKey.placeholder": "{ \"type\": \"service_account\", \"project_id\": \"xxx\", \"private_key_id\": … }",
		"vertexai.apiKey.title": "Vertex AI Keys",
		"vertexai.region.desc": "选择 Vertex AI 服务的区域。某些模型如 Gemini 2.5 仅在特定区域可用（如 global）",
		"vertexai.region.placeholder": "选择区域",
		"vertexai.region.title": "Vertex AI 区域",
		"zeroone.title": "01.AI 零一万物",
		"zhipu.title": "智谱"
	},
	en: {
		"azure.azureApiVersion.desc": "Azure API version, follow the format YYYY-MM-DD, check the [latest version](https://learn.microsoft.com/en-us/azure/ai-services/openai/reference#chat-completions)",
		"azure.azureApiVersion.fetch": "Fetch list",
		"azure.azureApiVersion.title": "Azure API version",
		"azure.empty": "Please enter a model ID to add the first model",
		"azure.endpoint.desc": "When checking resources from the Azure portal, you can find this value in the 'Keys and Endpoints' section. Azure OpenAI endpoints from the Responses API path are also supported.",
		"azure.endpoint.placeholder": "https://your-resource.cognitiveservices.azure.com/openai/responses",
		"azure.endpoint.title": "Azure API address",
		"azure.modelListPlaceholder": "Select or add the OpenAI model you deployed",
		"azure.title": "Azure OpenAI",
		"azure.token.desc": "When checking resources from the Azure portal, you can find this value in the 'Keys and Endpoints' section. You can use KEY1 or KEY2",
		"azure.token.placeholder": "Azure API key",
		"azure.token.title": "API key",
		"azureai.azureApiVersion.desc": "The API version for Azure, following the YYYY-MM-DD format. Refer to the [latest version](https://learn.microsoft.com/en-us/azure/ai-services/openai/reference#chat-completions)",
		"azureai.azureApiVersion.fetch": "Fetch list",
		"azureai.azureApiVersion.title": "Azure API version",
		"azureai.endpoint.desc": "Find the Azure AI model inference endpoint from the Azure AI project overview",
		"azureai.endpoint.placeholder": "https://ai-userxxxxxxxxxx.services.ai.azure.com/models",
		"azureai.endpoint.title": "Azure AI endpoint",
		"azureai.title": "Azure OpenAI",
		"azureai.token.desc": "Find the API key from the Azure AI project overview",
		"azureai.token.placeholder": "Azure key",
		"azureai.token.title": "Key",
		"bedrock.accessKeyId.desc": "Enter AWS access key ID",
		"bedrock.accessKeyId.placeholder": "AWS access key ID",
		"bedrock.accessKeyId.title": "AWS access key ID",
		"bedrock.apiKey.desc": "Enter your Amazon Bedrock API key. Short-term API keys are recommended for production workloads.",
		"bedrock.apiKey.placeholder": "Amazon Bedrock API key",
		"bedrock.apiKey.title": "API key",
		"bedrock.authMode.desc": "Choose how requests authenticate with Amazon Bedrock",
		"bedrock.authMode.options.apiKey": "API key",
		"bedrock.authMode.options.awsCredentials": "AWS credentials",
		"bedrock.authMode.title": "Authentication",
		"bedrock.checker.desc": "Test whether the Bedrock authentication details are correct",
		"bedrock.region.desc": "Enter AWS region",
		"bedrock.region.placeholder": "AWS region",
		"bedrock.region.title": "AWS region",
		"bedrock.secretAccessKey.desc": "Enter AWS secret access key",
		"bedrock.secretAccessKey.placeholder": "AWS secret access key",
		"bedrock.secretAccessKey.title": "AWS secret access key",
		"bedrock.sessionToken.desc": "If you are using AWS SSO/STS, please enter your AWS session token",
		"bedrock.sessionToken.placeholder": "AWS session token",
		"bedrock.sessionToken.title": "AWS session token (optional)",
		"bedrock.title": "Bedrock",
		"bedrock.unlock.customRegion": "Custom service region",
		"bedrock.unlock.customSessionToken": "Custom session token",
		"bedrock.unlock.description": "Enter your Amazon Bedrock API key or AWS credentials to start the session. The app will not store your authentication configuration",
		"bedrock.unlock.imageGenerationDescription": "Enter your Amazon Bedrock API key or AWS credentials to start generating. The application will not store your authentication credentials.",
		"bedrock.unlock.title": "Use custom Bedrock authentication information",
		"cloudflare.apiKey.desc": "Please enter Cloudflare API key",
		"cloudflare.apiKey.placeholder": "Cloudflare API key",
		"cloudflare.apiKey.title": "Cloudflare API key",
		"cloudflare.baseURLOrAccountID.desc": "Enter your Cloudflare account ID or custom API address",
		"cloudflare.baseURLOrAccountID.placeholder": "Cloudflare account ID / custom API URL",
		"cloudflare.baseURLOrAccountID.title": "Cloudflare account ID / API address",
		"comfyui.apiKey.desc": "API key for bearer token authentication",
		"comfyui.apiKey.placeholder": "Enter API key",
		"comfyui.apiKey.required": "Please enter the API key",
		"comfyui.apiKey.title": "API key",
		"comfyui.authType.desc": "Select the authentication method for connecting to the ComfyUI server",
		"comfyui.authType.options.basic": "Basic authentication",
		"comfyui.authType.options.bearer": "Bearer token",
		"comfyui.authType.options.custom": "Custom authentication",
		"comfyui.authType.options.none": "No authentication",
		"comfyui.authType.placeholder": "Please select an authentication type",
		"comfyui.authType.title": "Authentication type",
		"comfyui.baseURL.desc": "ComfyUI server access address, e.g., http://localhost:8000",
		"comfyui.baseURL.placeholder": "http://127.0.0.1:8000",
		"comfyui.baseURL.required": "Please enter the ComfyUI service URL",
		"comfyui.baseURL.title": "ComfyUI service URL",
		"comfyui.checker.desc": "Test if the connection is properly configured",
		"comfyui.checker.title": "Connectivity check",
		"comfyui.customHeaders.addButton": "Add header",
		"comfyui.customHeaders.deleteTooltip": "Delete this header",
		"comfyui.customHeaders.desc": "Request headers required for custom authentication, formatted as key-value pairs",
		"comfyui.customHeaders.duplicateKeyError": "Header names cannot be duplicated",
		"comfyui.customHeaders.keyPlaceholder": "Key",
		"comfyui.customHeaders.required": "Please enter custom request headers",
		"comfyui.customHeaders.title": "Custom headers",
		"comfyui.customHeaders.valuePlaceholder": "Value",
		"comfyui.password.desc": "Password for basic authentication",
		"comfyui.password.placeholder": "Enter password",
		"comfyui.password.required": "Please enter the password",
		"comfyui.password.title": "Password",
		"comfyui.title": "ComfyUI",
		"comfyui.username.desc": "Username for basic authentication",
		"comfyui.username.placeholder": "Enter username",
		"comfyui.username.required": "Please enter the username",
		"comfyui.username.title": "Username",
		"createNewAiProvider.apiKey.placeholder": "Please enter your API key",
		"createNewAiProvider.apiKey.title": "API key",
		"createNewAiProvider.basicTitle": "Basic information",
		"createNewAiProvider.configTitle": "Configuration information",
		"createNewAiProvider.confirm": "Create",
		"createNewAiProvider.createSuccess": "Creation successful",
		"createNewAiProvider.description.placeholder": "Provider description (optional)",
		"createNewAiProvider.description.title": "Provider description",
		"createNewAiProvider.id.desc": "Unique identifier for the provider, which cannot be modified after creation",
		"createNewAiProvider.id.duplicate": "Provider ID already exists",
		"createNewAiProvider.id.format": "Can only contain numbers, lowercase letters, hyphens (-), and underscores (_) ",
		"createNewAiProvider.id.placeholder": "Suggested all lowercase, e.g., openai, cannot be modified after creation",
		"createNewAiProvider.id.required": "Please enter the provider ID",
		"createNewAiProvider.id.title": "Provider ID",
		"createNewAiProvider.logo.placeholder": "https://example.com/logo.png",
		"createNewAiProvider.logo.required": "Please upload a valid provider logo",
		"createNewAiProvider.logo.title": "Provider logo",
		"createNewAiProvider.name.placeholder": "Please enter the display name of the provider",
		"createNewAiProvider.name.required": "Please enter the provider name",
		"createNewAiProvider.name.title": "Provider name",
		"createNewAiProvider.proxyUrl.placeholder": "https://your-proxy-url.com/v1",
		"createNewAiProvider.proxyUrl.required": "Please enter the proxy address",
		"createNewAiProvider.proxyUrl.title": "Proxy URL",
		"createNewAiProvider.sdkType.placeholder": "openai/anthropic/azureai/ollama/...",
		"createNewAiProvider.sdkType.required": "Please select SDK type",
		"createNewAiProvider.sdkType.title": "Request format",
		"createNewAiProvider.title": "Create custom AI provider",
		"doubaospeech.accessToken.desc": "Legacy speech console only: the Access Token paired with the App ID. Leave empty when using an API Key",
		"doubaospeech.accessToken.placeholder": "Access token",
		"doubaospeech.accessToken.title": "Access token (legacy console)",
		"doubaospeech.apiKey.desc": "API Key from the new Volcengine speech console (API Key management). Recommended; it takes precedence over App ID + Access Token",
		"doubaospeech.apiKey.placeholder": "Doubao speech API key",
		"doubaospeech.apiKey.title": "API key",
		"doubaospeech.appId.desc": "Legacy speech console only: the App ID of your application, used together with the Access Token",
		"doubaospeech.appId.placeholder": "App ID",
		"doubaospeech.appId.title": "App ID (legacy console)",
		"github.personalAccessToken.desc": "Enter your GitHub PAT. Click [here](https://github.com/settings/tokens) to create one.",
		"github.personalAccessToken.placeholder": "ghp_xxxxxx",
		"github.personalAccessToken.title": "GitHub PAT",
		"huggingface.accessToken.desc": "Enter your HuggingFace token, click [here](https://huggingface.co/settings/tokens) to create one",
		"huggingface.accessToken.placeholder": "hf_xxxxxxxxx",
		"huggingface.accessToken.title": "HuggingFace token",
		"list.title.custom": "Custom provider not enabled",
		"list.title.disabled": "Disabled",
		"list.title.enabled": "Enabled",
		"menu.addCustomProvider": "Add custom provider",
		"menu.all": "All",
		"menu.list.custom": "Custom not enabled",
		"menu.list.disabled": "Disabled",
		"menu.list.disabledActions.sort": "Sort by",
		"menu.list.disabledActions.sortAlphabetical": "Sort alphabetically",
		"menu.list.disabledActions.sortAlphabeticalDesc": "Sort by reverse alphabetical order",
		"menu.list.disabledActions.sortDefault": "Default sort",
		"menu.list.enabled": "Enabled",
		"menu.notFound": "No search results found",
		"menu.searchProviders": "Search providers...",
		"menu.sort": "Custom sort",
		"newapi.apiKey.desc": "API key provided by the New API platform",
		"newapi.apiKey.placeholder": "New API API key",
		"newapi.apiKey.required": "API key is required",
		"newapi.apiKey.title": "API key",
		"newapi.apiUrl.desc": "API endpoint for the New API service, usually includes /v1",
		"newapi.apiUrl.title": "API URL",
		"newapi.enabled.title": "Enable New API",
		"newapi.models.batchSelect": "Select models in bulk ({{count}} items)",
		"newapi.models.fetch": "Fetch model list",
		"newapi.models.selected": "Selected models",
		"newapi.models.title": "Available models",
		"newapi.title": "New API",
		"ollama.checker.desc": "Test if the proxy address is correctly filled in",
		"ollama.checker.title": "Connectivity check",
		"ollama.customModelName.desc": "Add custom models, separate multiple models with commas",
		"ollama.customModelName.placeholder": "vicuna, llava, codellama, llama2:13b-text",
		"ollama.customModelName.title": "Custom model name",
		"ollama.download.desc": "Ollama is downloading the model. Please try not to close this page. The download will resume from where it left off if interrupted.",
		"ollama.download.failed": "Model download failed. Please check your network or Ollama settings and try again.",
		"ollama.download.remainingTime": "Remaining time",
		"ollama.download.speed": "Speed",
		"ollama.download.title": "Downloading model {{model}}",
		"ollama.endpoint.desc": "Must include http(s)://; can be left blank if not specified locally.",
		"ollama.endpoint.title": "Interface proxy address",
		"ollama.title": "Ollama",
		"ollama.unlock.cancel": "Cancel download",
		"ollama.unlock.confirm": "Download",
		"ollama.unlock.description": "Enter your Ollama model tag to continue the session",
		"ollama.unlock.downloaded": "{{completed}} / {{total}}",
		"ollama.unlock.starting": "Starting download...",
		"ollama.unlock.title": "Download specified Ollama model",
		"providerModels.batchSelect.selected": "{{count}} models selected",
		"providerModels.batchSelect.title": "Bulk selection",
		"providerModels.config.aesGcm": "Your key and proxy URL will be encrypted using <1>AES-GCM</1> encryption algorithm",
		"providerModels.config.apiKey.desc": "Please enter your {{name}} API key",
		"providerModels.config.apiKey.descWithUrl": "Please enter your {{name}} API key. <3>Click here to get it</3>",
		"providerModels.config.apiKey.placeholder": "{{name}} API key",
		"providerModels.config.apiKey.title": "API key",
		"providerModels.config.baseURL.desc": "Must include http(s)://",
		"providerModels.config.baseURL.invalid": "Please enter a valid URL",
		"providerModels.config.baseURL.placeholder": "https://your-proxy-url.com/v1",
		"providerModels.config.baseURL.title": "API proxy URL",
		"providerModels.config.builtinNotice": "Built-in providers cannot be removed from the list. If you don’t use this provider, just disable it.",
		"providerModels.config.checker.button": "Check",
		"providerModels.config.checker.desc": "Test if the API key and proxy URL are correctly filled",
		"providerModels.config.checker.pass": "Check passed",
		"providerModels.config.checker.title": "Connectivity check",
		"providerModels.config.fetchOnClient.desc": "Client request mode will initiate session requests directly from the browser, which can improve response speed",
		"providerModels.config.fetchOnClient.title": "Use client request mode",
		"providerModels.config.helpDoc": "Configuration guide",
		"providerModels.config.oauth.authError": "Authorization failed. Please try again.",
		"providerModels.config.oauth.authorized": "Authorized",
		"providerModels.config.oauth.authorizedDesc": "You have connected to {{name}}. Click to disconnect.",
		"providerModels.config.oauth.cancel": "Cancel",
		"providerModels.config.oauth.codeExpired": "Authorization code has expired. Please try again.",
		"providerModels.config.oauth.connect": "Connect",
		"providerModels.config.oauth.connectDesc": "Click to authorize via browser. No API key required.",
		"providerModels.config.oauth.connected": "Connected",
		"providerModels.config.oauth.connecting": "Connecting...",
		"providerModels.config.oauth.copyCode": "Copy code",
		"providerModels.config.oauth.denied": "Authorization was denied. Please try again.",
		"providerModels.config.oauth.desc": "Authorize with your {{name}} account to access models through your subscription.",
		"providerModels.config.oauth.disconnect": "Disconnect",
		"providerModels.config.oauth.disconnectConfirm": "Are you sure you want to disconnect? You will need to re-authorize to use this provider.",
		"providerModels.config.oauth.enterCode": "Enter the code below on the authorization page. If it did not open automatically, go to:",
		"providerModels.config.oauth.polling": "Waiting for authorization...",
		"providerModels.config.oauth.retry": "Retry",
		"providerModels.config.oauth.title": "OAuth authorization",
		"providerModels.config.responsesApi.desc": "Uses OpenAI's next-generation request format specification to unlock advanced features like chain-of-thought (supported by OpenAI models only)",
		"providerModels.config.responsesApi.title": "Use Responses API specification",
		"providerModels.config.waitingForMore": "More models are currently <1>planned for integration</1>, please stay tuned",
		"providerModels.createNew.title": "Create custom AI model",
		"providerModels.item.config": "Configure model",
		"providerModels.item.customModelCards.addNew": "Create and add {{id}} model",
		"providerModels.item.customModelCards.confirmDelete": "You are about to delete this custom model. Once deleted, it cannot be recovered. Please proceed with caution.",
		"providerModels.item.delete.confirm": "Are you sure you want to delete model {{displayName}}?",
		"providerModels.item.delete.success": "Deletion successful",
		"providerModels.item.delete.title": "Delete model",
		"providerModels.item.modelConfig.azureDeployName.extra": "Field used for actual requests in Azure OpenAI",
		"providerModels.item.modelConfig.azureDeployName.placeholder": "Please enter the model deployment name in Azure",
		"providerModels.item.modelConfig.azureDeployName.title": "Model deployment name",
		"providerModels.item.modelConfig.deployName.extra": "This field will be used as the model ID when sending requests",
		"providerModels.item.modelConfig.deployName.placeholder": "Please enter the actual deployment name or ID of the model",
		"providerModels.item.modelConfig.deployName.title": "Model deployment name",
		"providerModels.item.modelConfig.displayName.placeholder": "Please enter the display name of the model, e.g., ChatGPT, GPT-4, etc.",
		"providerModels.item.modelConfig.displayName.title": "Model display name",
		"providerModels.item.modelConfig.extendParams.extra": "Choose extended parameters supported by the model. Hover an option to preview controls. Incorrect configs may cause request failures.",
		"providerModels.item.modelConfig.extendParams.options.disableContextCaching.hint": "For Claude models; can lower cost and speed up responses.",
		"providerModels.item.modelConfig.extendParams.options.enableAdaptiveThinking.hint": "For Claude Opus 4.6; toggles adaptive thinking on or off.",
		"providerModels.item.modelConfig.extendParams.options.enableReasoning.hint": "For Claude, DeepSeek and other reasoning models; unlock deeper thinking.",
		"providerModels.item.modelConfig.extendParams.options.imageAspectRatio.hint": "For Gemini image generation models; controls aspect ratio of generated images.",
		"providerModels.item.modelConfig.extendParams.options.imageAspectRatio2.hint": "For Nano Banana 2; controls aspect ratio of generated images (supports extra-wide 1:4, 4:1, 1:8, 8:1).",
		"providerModels.item.modelConfig.extendParams.options.imageResolution.hint": "For Gemini 3 image generation models; controls resolution of generated images.",
		"providerModels.item.modelConfig.extendParams.options.imageResolution2.hint": "For Gemini 3.1 Flash Image models; controls resolution of generated images (supports 512px).",
		"providerModels.item.modelConfig.extendParams.options.preserveThinking.hint": "For Qwen3.6 Plus, GLM-5 and GLM-4.7; sends historical assistant reasoning back to model context (preserve_thinking / clear_thinking=false).",
		"providerModels.item.modelConfig.extendParams.options.reasoningBudgetToken.hint": "For Claude, Qwen3 and similar; controls token budget for reasoning.",
		"providerModels.item.modelConfig.extendParams.options.reasoningBudgetToken32k.hint": "For GLM-5 and GLM-4.7; controls token budget for reasoning (max 32k).",
		"providerModels.item.modelConfig.extendParams.options.reasoningBudgetToken80k.hint": "For Qwen3 series; controls token budget for reasoning (max 80k).",
		"providerModels.item.modelConfig.extendParams.options.reasoningMode.hint": "For GPT-5.6 Responses API; switches between standard and Pro reasoning modes.",
		"providerModels.item.modelConfig.extendParams.options.textVerbosity.hint": "For GPT-5+ series; controls output verbosity.",
		"providerModels.item.modelConfig.extendParams.options.thinking.hint": "For some Doubao models; allow model to decide whether to think deeply.",
		"providerModels.item.modelConfig.extendParams.options.thinkingBudget.hint": "For Gemini series; controls thinking budget.",
		"providerModels.item.modelConfig.extendParams.options.urlContext.hint": "For Gemini series; supports providing URL context.",
		"providerModels.item.modelConfig.extendParams.placeholder": "Select extended parameters to enable",
		"providerModels.item.modelConfig.extendParams.previewFallback": "Preview unavailable",
		"providerModels.item.modelConfig.extendParams.title": "Extended parameters",
		"providerModels.item.modelConfig.files.extra": "The current file upload implementation is just a hack solution, limited to self-experimentation. Please wait for complete file upload capabilities in future implementations.",
		"providerModels.item.modelConfig.files.title": "File upload support",
		"providerModels.item.modelConfig.functionCall.extra": "This configuration will only enable the model's ability to use tools, allowing tools to be added to the model. However, whether the model can truly use the tools depends entirely on the model itself; please test for usability on your own.",
		"providerModels.item.modelConfig.functionCall.title": "Support for tool calling",
		"providerModels.item.modelConfig.id.duplicate": "A model with this ID already exists. Use a different model ID.",
		"providerModels.item.modelConfig.id.extra": "This cannot be modified after creation and will be used as the model ID when calling AI",
		"providerModels.item.modelConfig.id.placeholder": "Please enter the model ID, e.g., gpt-4o or claude-3.5-sonnet",
		"providerModels.item.modelConfig.id.title": "Model ID",
		"providerModels.item.modelConfig.imageOutput.extra": "This setting enables the model's image generation capability only. The actual performance depends entirely on the model itself. Please test the model to determine if it supports image generation.",
		"providerModels.item.modelConfig.imageOutput.title": "Supports image generation",
		"providerModels.item.modelConfig.modalTitle": "Custom model configuration",
		"providerModels.item.modelConfig.reasoning.extra": "This configuration will enable the model's deep thinking capabilities, and the specific effects depend entirely on the model itself. Please test whether this model has usable deep thinking abilities.",
		"providerModels.item.modelConfig.reasoning.title": "Support deep thinking",
		"providerModels.item.modelConfig.reasoningEffort.controlsThinking": "Effort also switches thinking: Off disables thinking, any other level enables it",
		"providerModels.item.modelConfig.reasoningEffort.default": "Default",
		"providerModels.item.modelConfig.reasoningEffort.defaultPlaceholder": "Not set: uses the same model from other providers, else the middle level",
		"providerModels.item.modelConfig.reasoningEffort.extra": "Select the effort levels this model accepts. The default is sent when the user has not picked one. Leave all unchecked to inherit the levels of the same model from other providers; without any, the model has no effort control.",
		"providerModels.item.modelConfig.reasoningEffort.title": "Reasoning effort",
		"providerModels.item.modelConfig.search.extra": "This setting enables the model's built-in web search capability. Whether the built-in search engine is supported depends on the model itself. Please test the model to verify the availability of this feature.",
		"providerModels.item.modelConfig.search.title": "Supports web search",
		"providerModels.item.modelConfig.tokens.extra": "Set the maximum number of tokens supported by the model",
		"providerModels.item.modelConfig.tokens.title": "Maximum context window",
		"providerModels.item.modelConfig.tokens.unlimited": "Unlimited",
		"providerModels.item.modelConfig.ttsVoice.extra": "Used when a speech request does not name a voice. Leave empty to use the model default.",
		"providerModels.item.modelConfig.ttsVoice.placeholder": "Model default ({{voice}})",
		"providerModels.item.modelConfig.ttsVoice.placeholderCustom": "Enter a voice ID",
		"providerModels.item.modelConfig.ttsVoice.title": "Default voice",
		"providerModels.item.modelConfig.type.extra": "Different model types have distinct use cases and capabilities",
		"providerModels.item.modelConfig.type.options.asr": "Speech-to-text",
		"providerModels.item.modelConfig.type.options.chat": "Chat",
		"providerModels.item.modelConfig.type.options.decision": "Decision",
		"providerModels.item.modelConfig.type.options.embedding": "Embedding",
		"providerModels.item.modelConfig.type.options.image": "Image generation",
		"providerModels.item.modelConfig.type.options.realtime": "Real-time chat",
		"providerModels.item.modelConfig.type.options.text2music": "Text-to-music",
		"providerModels.item.modelConfig.type.options.tts": "Text-to-speech",
		"providerModels.item.modelConfig.type.options.video": "Video generation",
		"providerModels.item.modelConfig.type.placeholder": "Please select a model type",
		"providerModels.item.modelConfig.type.title": "Model type",
		"providerModels.item.modelConfig.video.extra": "This setting enables video recognition configuration within the application. Whether video recognition is supported depends entirely on the model itself. Please test the model to verify the availability of this feature.",
		"providerModels.item.modelConfig.video.title": "Supports video recognition",
		"providerModels.item.modelConfig.vision.extra": "This configuration will only enable image upload capabilities in the application. Whether recognition is supported depends entirely on the model itself. Please test the visual recognition capabilities of the model yourself.",
		"providerModels.item.modelConfig.vision.title": "Support vision",
		"providerModels.item.pricing.audioOutputTokens": "Audio output ${{amount}}/M",
		"providerModels.item.pricing.image": "${{amount}}/Image",
		"providerModels.item.pricing.inputCharts": "${{amount}}/M characters",
		"providerModels.item.pricing.inputMinutes": "${{amount}}/Minutes",
		"providerModels.item.pricing.inputTokens": "Input ${{amount}}/M",
		"providerModels.item.pricing.outputTokens": "Output ${{amount}}/M",
		"providerModels.item.pricing.second": "${{amount}}/Second",
		"providerModels.item.pricing.song": "${{amount}}/Song",
		"providerModels.item.releasedAt": "Released at {{releasedAt}}",
		"providerModels.list.addNew": "Add model",
		"providerModels.list.disabled": "Disabled",
		"providerModels.list.disabledActions.showMore": "Show all",
		"providerModels.list.disabledActions.sort": "Sort by",
		"providerModels.list.disabledActions.sortAlphabetical": "Sort alphabetically",
		"providerModels.list.disabledActions.sortAlphabeticalDesc": "Sort by reverse alphabetical order",
		"providerModels.list.disabledActions.sortDefault": "Default sort",
		"providerModels.list.disabledActions.sortReleasedAt": "Sort by earliest release date",
		"providerModels.list.disabledActions.sortReleasedAtDesc": "Sort by latest release date",
		"providerModels.list.empty.desc": "Please create a custom model or pull a model to get started.",
		"providerModels.list.empty.title": "No available models",
		"providerModels.list.enabled": "Enabled",
		"providerModels.list.enabledActions.disableAll": "Disable all",
		"providerModels.list.enabledActions.enableAll": "Enable all",
		"providerModels.list.enabledActions.sort": "Custom model sorting",
		"providerModels.list.enabledEmpty": "No enabled models available. Please enable your preferred models from the list below~",
		"providerModels.list.fetcher.clear": "Clear fetched models",
		"providerModels.list.fetcher.duplicatesRemoved": "Duplicate entries removed ({{count}}): {{ids}}",
		"providerModels.list.fetcher.duplicatesRemovedWithMore": "Duplicate entries removed ({{count}}): {{ids}} (+{{remainingCount}} more IDs)",
		"providerModels.list.fetcher.error": "Failed to fetch models: {{message}}",
		"providerModels.list.fetcher.errorFallback": "Unknown error",
		"providerModels.list.fetcher.fetch": "Fetch models",
		"providerModels.list.fetcher.fetching": "Fetching model list...",
		"providerModels.list.fetcher.latestTime": "Last updated: {{time}}",
		"providerModels.list.fetcher.noLatestTime": "Model list not yet fetched",
		"providerModels.list.noModelsInCategory": "No enabled models in this category",
		"providerModels.list.resetAll.conform": "Are you sure you want to reset all modifications to the current model? After resetting, the current model list will return to its default state.",
		"providerModels.list.resetAll.success": "Reset successful",
		"providerModels.list.resetAll.title": "Reset all modifications",
		"providerModels.list.search": "Search models...",
		"providerModels.list.searchResult": "{{count}} models found",
		"providerModels.list.title": "Model list",
		"providerModels.searchNotFound": "No search results found",
		"providerModels.tabs.all": "All",
		"providerModels.tabs.asr": "ASR",
		"providerModels.tabs.chat": "Chat",
		"providerModels.tabs.decision": "Decision",
		"providerModels.tabs.embedding": "Embedding",
		"providerModels.tabs.image": "Image",
		"providerModels.tabs.text2music": "Music",
		"providerModels.tabs.tts": "TTS",
		"providerModels.tabs.video": "Video",
		"sortModal.success": "Sort update successful",
		"sortModal.title": "Custom order",
		"sortModal.update": "Update",
		"unsloth.checker.guidance": "For browser network errors, check that Studio allows this page through CORS. For authentication errors, enter a real Studio API key; keyless terminal access does not grant browser access.",
		"unsloth.checker.setupGuide": "Unsloth connection setup guide",
		"updateAiProvider.confirmDelete": "Delete this AI provider?",
		"updateAiProvider.confirmDeleteDescription": "Once deleted, this AI provider cannot be recovered.",
		"updateAiProvider.deleteSuccess": "Deletion successful",
		"updateAiProvider.tooltip": "Update provider basic configuration",
		"updateAiProvider.updateSuccess": "Update successful",
		"updateCustomAiProvider.title": "Update custom AI provider configuration",
		"vertexai.apiKey.desc": "Enter your Vertex AI keys",
		"vertexai.apiKey.placeholder": "{ \"type\": \"service_account\", \"project_id\": \"xxx\", \"private_key_id\": ... }",
		"vertexai.apiKey.title": "Vertex AI keys",
		"vertexai.region.desc": "Select the region for Vertex AI service. Some models like Gemini 2.5 are only available in specific regions (e.g., global)",
		"vertexai.region.placeholder": "Select region",
		"vertexai.region.title": "Vertex AI region",
		"zeroone.title": "01.AI Zero One Everything",
		"zhipu.title": "Zhipu"
	}
};
// src/catalog/lobehub-provider-descriptions.json
var lobehub_provider_descriptions_default = {
	zh: {
		"ai21": "AI21 Labs 为企业构建基础模型和 AI 系统，加速生成式 AI 的落地应用。",
		"ai302": "302.AI 是一个按需付费的 AI 平台，提供丰富的 AI API 和在线 AI 应用目录。",
		"ai360": "360 AI 是来自 360 的模型与服务平台，提供如 360GPT2 Pro、360GPT Pro 和 360GPT Turbo 等自然语言处理模型，结合大参数规模与多模态能力，支持文本生成、语义理解、对话与代码处理，定价灵活，满足多样化需求。",
		"aihubmix": "AIHubMix 通过统一 API 提供多种 AI 模型的访问能力。",
		"akashchat": "Akash 是一个无需许可的云资源市场，与传统云提供商相比，其定价具有竞争力。",
		"antgroup": "蚂蚁百灵（Ant Ling）是蚂蚁集团通用人工智能（AGI）计划的核心基础模型系列，致力于构建并开放前沿基础模型能力。我们相信，智能的发展需要走向开放、共享和可扩展，从小事出发，推动通用人工智能的稳健演进与真实落地。",
		"anthropic": "Anthropic 构建了先进的语言模型，如 Claude 3.5 Sonnet、Claude 3 Sonnet、Claude 3 Opus 和 Claude 3 Haiku，兼顾智能、速度与成本，适用于企业级到快速响应等多种场景。",
		"azure": "Azure 提供先进的 AI 模型，包括 GPT-3.5 和 GPT-4 系列，支持多种数据类型和复杂任务，注重安全、可靠与可持续的 AI 实践。",
		"azureai": "Azure 提供先进的 AI 模型，包括 GPT-3.5 和 GPT-4 系列，支持多种数据类型和复杂任务，注重安全、可靠与可持续的 AI 实践。",
		"baichuan": "百川智能专注于基础模型研发，具备强大的中文知识理解、长文本处理与创意生成能力。其模型（如百川4、百川3 Turbo、百川3 Turbo 128k）针对不同场景优化，性价比高。",
		"bailiancodingplan": "阿里云百炼编程计划是一项专用的 AI 编程服务，通过专属端点提供来自通义千问、智谱、Kimi 和 MiniMax 的编程优化模型。",
		"bedrock": "Amazon Bedrock 为企业提供先进的语言与视觉模型，包括 Anthropic Claude 和 Meta Llama 3.1，涵盖轻量级到高性能选项，支持文本、对话与图像任务。",
		"bfl": "一家前沿 AI 研究实验室，致力于构建未来的视觉基础设施。",
		"cerebras": "Cerebras 是基于其 CS-3 系统构建的推理平台，专注于超低延迟和高吞吐量的大模型服务，适用于代码生成和智能体等实时任务。",
		"chatgpt": "通过 Codex 使用包含在您的 ChatGPT 订阅中的模型，无需 OpenAI 平台 API 密钥。",
		"cloudflare": "在 Cloudflare 全球网络上运行无服务器、GPU 加速的机器学习模型。",
		"cohere": "Cohere 提供前沿的多语言模型、先进的检索能力和 AI 工作空间，为现代企业提供一体化、安全的平台。",
		"cometapi": "CometAPI 提供对 OpenAI、Anthropic、Google 等前沿模型的访问，用户可根据不同需求选择最优模型与价格。",
		"comfyui": "一个强大的开源工作流引擎，支持图像、视频和音频生成，兼容 SD、FLUX、Qwen、混元、WAN 等模型，支持节点式编辑与私有部署。",
		"deepseek": "DeepSeek 专注于人工智能研究与应用。其最新的 DeepSeek V4 系列包含 Flash 和 Pro 两个版本，具备 100 万上下文窗口和混合式思维能力，在推理与智能体基准测试中可与领先的闭源前沿模型竞争。",
		"doubaospeech": "豆包语音（字节跳动火山引擎）基于 Seed-TTS 2.0 模型与官方音色，合成自然的中英文语音。",
		"elevenlabs": "ElevenLabs 是一家 AI 音频公司，其文本转语音模型可生成 90 多种语言的逼真、富有表现力的语音，并提供丰富的音色库与声音克隆能力。",
		"fal": "一个为开发者打造的生成式媒体平台。",
		"fireworksai": "Fireworks AI 提供先进的语言模型服务，支持函数调用与多模态处理。Firefunction V2（基于 Llama-3）优化了函数调用、对话与指令执行，FireLLaVA-13B 支持图文混合输入，另有 Llama 与 Mixtral 系列模型。",
		"fishaudio": "Fish Audio 提供富有表现力的多语种语音合成（S2.1 Pro、Drama 3），支持用自然语言指导演绎，并支持声音克隆。",
		"giteeai": "Gitee AI Serverless API 为开发者提供即插即用的大模型推理服务。",
		"github": "通过 GitHub Models，开发者可使用行业领先模型构建 AI 工程项目。",
		"githubcopilot": "通过您的 GitHub Copilot 订阅访问 Claude、GPT 和 Gemini 模型。",
		"glmcodingplan": "GLM Coding Plan 提供对智谱 AI 模型（包括 GLM-5 和 GLM-4.7）的访问，适用于编程任务，采用固定月费订阅模式。",
		"google": "Google 的 Gemini 系列是其最先进的通用 AI，由 Google DeepMind 构建，支持文本、代码、图像、音频与视频的多模态应用，具备从数据中心到移动设备的高效扩展能力。",
		"groq": "Groq 的 LPU 推理引擎在基准测试中表现卓越，具备极高速度与效率，为低延迟云端大模型推理设立新标杆。",
		"higress": "Higress 是阿里巴巴内部打造的云原生 API 网关，解决 Tengine 重载对长连接的影响及 gRPC/Dubbo 负载均衡的不足。",
		"huggingface": "Hugging Face 推理 API 提供快速访问数千个高性能模型，适用于原型开发与机器学习实验。",
		"hunyuan": "腾讯自研大模型，具备强大的中文写作能力、复杂语境下的推理能力与任务执行稳定性。",
		"infiniai": "为应用开发者提供高性能、易用、安全的大模型服务，覆盖从模型开发到生产部署的完整流程。",
		"internlm": "一个专注于大模型研究与工具链的开源组织，提供高效、易用的平台，让前沿模型与算法触手可及。",
		"jina": "Jina AI 成立于 2020 年，是领先的搜索 AI 公司，其搜索技术栈包括向量模型、重排序器与小型语言模型，支持构建高质量的生成式与多模态搜索应用。",
		"kimicodingplan": "Kimi Code Plan 由 Moonshot AI 提供，通过固定月费订阅方式访问 Kimi 模型（包括 K2.5）用于编程任务。",
		"lmstudio": "LM Studio 是一款桌面应用，支持在本地开发与实验大语言模型。",
		"lobebase": "LobeBase 是 LobeHub 团队推出的大模型 API 网关：一个 API Key 即可调用 Claude、GPT、Gemini、Grok、Qwen、GLM、Kimi、DeepSeek、MiniMax 和 MiMo 等模型，各模型按官方 API 格式提供，按官方价格计费。",
		"lobehub": "LobeHub Cloud 使用官方 API 访问 AI 模型，并根据模型 token 用量以美元计费。",
		"longcat": "LongCat 是由美团自主研发的生成式 AI 大模型系列，旨在通过高效的计算架构和强大的多模态能力，提升企业内部工作效率并推动创新应用的发展。",
		"magpie": "magpie 是一个 LLM 网关：您拥有的每个模型和订阅都通过一个端点提供服务。",
		"meta": "Meta 构建 AI 模型与产品，帮助人们交流、创作和完成任务，旗下包括 Llama 和 Muse 模型系列。",
		"minimax": "MiniMax 成立于 2021 年，致力于构建通用 AI，拥有多模态基础模型，包括万亿参数的 MoE 文本模型、语音模型与视觉模型，并推出海螺 AI 等应用。",
		"minimaxcodingplan": "MiniMax Token Plan 通过固定月费订阅方式访问 MiniMax 模型（包括 M4 和 M3.1 Flash）用于编程任务。",
		"mistral": "Mistral 提供先进的通用、专业与研究型模型，支持复杂推理、多语言任务与代码生成，具备函数调用能力以实现定制集成。",
		"modelscope": "ModelScope 是阿里云的模型即服务平台，提供丰富的 AI 模型与推理服务。",
		"moonshot": "Moonshot（北京月之暗面科技）推出多款 NLP 模型，适用于内容创作、科研、推荐与医疗分析等场景，具备强大的长文本与复杂生成能力。",
		"nebius": "Nebius 通过大规模 GPU 集群与垂直整合的云平台，为全球 AI 创新者提供高性能基础设施。",
		"newapi": "一个开源的多 AI 服务聚合与路由平台。",
		"novita": "Novita AI 提供灵活、可靠、性价比高的 LLM 与图像生成 API，支持 Llama 3、Mistral 等模型，适合生成式 AI 初创企业的可扩展开发需求。",
		"nvidia": "NVIDIA NIM 提供自托管、GPU 加速的推理微服务容器，适用于云端、数据中心、RTX AI PC 与工作站，支持预训练与自定义模型。",
		"ollama": "Ollama 提供涵盖代码生成、数学、多语言处理与对话的模型，支持企业级与本地部署。",
		"ollamacloud": "Ollama Cloud 提供托管推理服务，开箱即用访问 Ollama 模型库与兼容 OpenAI 的 API。",
		"openai": "OpenAI 是领先的 AI 研究实验室，其 GPT 模型推动自然语言处理发展，在科研、商业与创新中表现卓越、价值显著。",
		"opencodecodingplan": "OpenCode Go 是一项每月 10 美元的订阅服务，提供对精选开源编码模型的稳定访问，包括 GLM、Kimi、MiMo、Qwen、MiniMax。",
		"opencodezen": "OpenCode Zen 通过单一 API 密钥即可访问来自 OpenAI、Anthropic、Moonshot、MiniMax、智谱、Qwen 等多个来源的精选模型。",
		"openrouter": "OpenRouter 提供对 OpenAI、Anthropic、LLaMA 等前沿模型的访问，用户可根据需求选择最优模型与价格。",
		"perplexity": "Perplexity 提供先进的对话模型，包括 Llama 3.1 变体，适用于在线与离线使用及复杂 NLP 任务。",
		"ppio": "PPIO 提供可靠、性价比高的开源模型 API，支持 DeepSeek、Llama、Qwen 等主流模型。",
		"qiniu": "七牛云提供可靠、性价比高的实时与批量 AI 推理服务，使用便捷。",
		"qwen": "Qwen 是阿里云的大规模语言模型，具备强大的理解与生成能力，覆盖问答、写作、观点表达与代码等多个领域。",
		"replicate": "Replicate 通过简单的云 API 运行开源图像模型，如 FLUX 与 Stable Diffusion。",
		"sambanova": "SambaNova Cloud 让开发者以极快速度使用顶级开源模型进行推理。",
		"search1api": "Search1API 提供 DeepSeek 模型访问，支持可选联网功能，涵盖多个参数规模的标准与极速版本。",
		"sensenova": "SenseNova 基于商汤基础设施，提供高效、易用的全栈大模型服务。",
		"siliconcloud": "SiliconCloud 是基于强大开源模型构建的高性价比生成式 AI 云服务。",
		"spark": "讯飞星火提供强大的多语言 AI 能力，广泛应用于智能硬件、医疗、金融等垂直领域，推动创新发展。",
		"stepfun": "Stepfun 模型具备领先的多模态与复杂推理能力，支持长文本理解与强大的自主搜索编排。",
		"straico": "Straico 致力于简化 AI 集成，通过提供一个整合了顶尖文本、图像和音频生成式 AI 模型的统一工作空间，赋能营销人员、企业家及爱好者等各类用户，实现对多样化 AI 工具的无缝访问。",
		"streamlake": "快手万擎是企业级模型服务与AI算力云平台，集成高性能模型推理、低成本模型定制与全托管服务，助力企业专注于AI应用创新，无需担忧底层算力的复杂性与成本。",
		"supergrok": "通过您的 SuperGrok 或 X 高级订阅访问 Grok 模型，无需 API 密钥。",
		"taichu": "太初是中科院自动化所与武汉人工智能研究院联合研发的新一代多模态模型，支持多轮问答、写作、图像生成、3D 理解与信号分析，具备更强的认知与创造力。",
		"tencentcloud": "腾讯云大模型知识引擎原子能力为企业与开发者提供端到端知识问答服务，支持文档解析、切分、向量化、多轮重写等模块化服务，助力构建定制 AI 方案。",
		"togetherai": "Together AI 提供领先性能的创新模型，支持广泛定制、快速扩展与简便部署，满足企业需求。",
		"typesafe": "TypeSafe 提供 System One 模型，可通过校准概率回答类型化问题，以支持可靠的应用决策。",
		"unsloth": "Unsloth 是一个用于本地微调与运行大语言模型的框架，可将加载的 GGUF 模型通过 OpenAI 兼容 API 对外提供服务。",
		"upstage": "Upstage 构建面向商业需求的 AI 模型，包括 Solar LLM 与文档 AI，其聊天 API 支持函数调用、翻译、向量化与行业场景应用。",
		"v0": "v0 是一款配对编程助手，可将自然语言想法转化为项目中的代码与界面。",
		"vercelaigateway": "Vercel AI Gateway 提供统一 API，支持 100 多个模型（包括 OpenAI、Anthropic、Google 等），具备预算控制、使用监控、负载均衡与故障转移功能。",
		"vertexai": "Google 的 Gemini 系列是其最先进的通用 AI，由 Google DeepMind 构建，支持文本、代码、图像、音频与视频的多模态应用，具备从数据中心到移动设备的高效扩展能力。",
		"vllm": "vLLM 是一个快速、易用的大模型推理与服务库。",
		"volcengine": "字节跳动的模型服务平台，提供安全、功能丰富、具备价格优势的模型访问服务，并支持数据、微调、推理与评估的端到端工具链。",
		"volcenginecodingplan": "火山方舟 Coding Plan 由字节跳动提供，通过固定月费订阅方式访问多种编程模型（包括 Doubao-Seed-Code、GLM-4.7、DeepSeek-V3.2 和 Kimi-K2.5）。",
		"wenxin": "文心是一个面向企业的基础模型与 AI 原生应用开发一体化平台，提供生成式 AI 模型与应用工作流的端到端工具支持。",
		"xai": "xAI 致力于构建加速科学发现的 AI，使命是加深人类对宇宙的理解。",
		"xiaomimimo": "小米 MiMo 提供兼容 OpenAI API 的对话模型服务。mimo-v2-flash 模型支持深度推理、流式输出、函数调用、256K 上下文窗口，以及最多 128K 的输出。",
		"xinference": "Xorbits Inference（Xinference）是一个开源平台，简化 AI 模型的运行与集成，支持在本地或云端运行开源大模型、向量模型与多模态模型，构建强大的 AI 应用。",
		"zenmux": "ZenMux 是一个统一的 AI 聚合平台，支持 OpenAI、Anthropic、Google VertexAI 等，具备灵活路由能力，便于模型切换与管理。",
		"zeroone": "01.AI 推动以人为本的 AI 2.0 革命，利用大模型创造经济与社会价值，构建新型 AI 生态与商业模式。",
		"zhipu": "智谱 AI 提供开放平台，涵盖文本处理、图像理解与代码辅助等多模态与语言模型能力。"
	},
	en: {
		"ai21": "AI21 Labs builds foundation models and AI systems for enterprises, accelerating generative AI in production.",
		"ai302": "302.AI is a pay-as-you-go AI platform offering a broad catalog of AI APIs and online AI apps.",
		"ai360": "360 AI is a model and service platform from 360, offering NLP models like 360GPT2 Pro, 360GPT Pro, and 360GPT Turbo. The models combine large-scale parameters and multimodal capabilities for text generation, semantic understanding, chat, and code, with flexible pricing for diverse needs.",
		"aihubmix": "AIHubMix provides access to multiple AI models through a unified API.",
		"akashchat": "Akash is a permissionless cloud resource marketplace with competitive pricing compared to traditional cloud providers.",
		"antgroup": "Ant Ling is the core foundation model series of Ant Group’s Artificial General Intelligence (AGI) initiative, dedicated to building and opening up cutting-edge foundational model capabilities. We believe that the development of intelligence must move toward openness, sharing, and scalability—starting from small, practical steps to drive the steady evolution and real-world deployment of AGI.",
		"anthropic": "Anthropic builds advanced language models like Claude 3.5 Sonnet, Claude 3 Sonnet, Claude 3 Opus, and Claude 3 Haiku, balancing intelligence, speed, and cost for workloads from enterprise to rapid-response use cases.",
		"azure": "Azure offers advanced AI models, including GPT-3.5 and GPT-4 series, for diverse data types and complex tasks with a focus on safe, reliable, and sustainable AI.",
		"azureai": "Azure provides advanced AI models, including GPT-3.5 and GPT-4 series, for diverse data types and complex tasks with a focus on safe, reliable, and sustainable AI.",
		"baichuan": "Baichuan AI focuses on foundation models with strong performance on Chinese knowledge, long-context processing, and creative generation. Its models (Baichuan 4, Baichuan 3 Turbo, Baichuan 3 Turbo 128k) are optimized for different scenarios and offer strong value.",
		"bailiancodingplan": "Aliyun Bailian Coding Plan is a specialized AI coding service providing access to coding-optimized models from Qwen, GLM, Kimi, and MiniMax via a dedicated endpoint.",
		"bedrock": "Amazon Bedrock provides enterprises with advanced language and vision models, including Anthropic Claude and Meta Llama 3.1, spanning lightweight to high-performance options for text, chat, and image tasks.",
		"bfl": "A leading frontier AI research lab building the visual infrastructure of tomorrow.",
		"cerebras": "Cerebras is an inference platform built on its CS-3 system, focused on ultra-low latency and high-throughput LLM service for real-time workloads like code generation and agent tasks.",
		"chatgpt": "Use models included with your ChatGPT subscription through Codex, without an OpenAI Platform API key.",
		"cloudflare": "Run serverless GPU-powered ML models across Cloudflare’s global network.",
		"cohere": "Cohere delivers cutting-edge multilingual models, advanced retrieval, and AI workspaces for modern enterprises—all in one secure platform.",
		"cometapi": "CometAPI provides access to frontier models from OpenAI, Anthropic, Google, and more, letting users choose the best model and pricing for diverse use cases.",
		"comfyui": "A powerful open-source workflow engine for image, video, and audio generation, supporting models like SD, FLUX, Qwen, Hunyuan, and WAN with node-based editing and private deployment.",
		"deepseek": "DeepSeek focuses on AI research and applications. Its latest DeepSeek V4 family ships in Flash and Pro variants with a 1M context window and hybrid thinking — competitive with leading closed frontier models on reasoning and agent benchmarks.",
		"doubaospeech": "Doubao Speech (ByteDance Volcengine) synthesizes natural Mandarin and English speech with the Seed-TTS 2.0 model and official voices.",
		"elevenlabs": "ElevenLabs is an AI audio company whose text-to-speech models generate lifelike, expressive speech in 90+ languages, with a large voice library and voice cloning.",
		"fal": "A generative media platform built for developers.",
		"fireworksai": "Fireworks AI provides advanced language model services with function calling and multimodal processing. Firefunction V2 (based on Llama-3) is optimized for function calls, chat, and instruction following, while FireLLaVA-13B supports mixed image-text inputs. Other notable models include the Llama and Mixtral families.",
		"fishaudio": "Fish Audio offers expressive multilingual text-to-speech (S2.1 Pro, Drama 3) with natural-language delivery directions and voice cloning.",
		"giteeai": "Gitee AI Serverless APIs provide plug-and-play LLM inference services for developers.",
		"github": "With GitHub Models, developers can build as AI engineers using industry-leading models.",
		"githubcopilot": "Access Claude, GPT, and Gemini models through your GitHub Copilot subscription.",
		"glmcodingplan": "GLM Coding Plan provides access to Zhipu AI models including GLM-5 and GLM-4.7 for coding tasks via a fixed-fee subscription.",
		"google": "Google's Gemini family is its most advanced general-purpose AI, built by Google DeepMind for multimodal use across text, code, images, audio, and video. It scales from data centers to mobile devices with strong efficiency and reach.",
		"groq": "Groq’s LPU inference engine delivers standout benchmark performance with exceptional speed and efficiency, setting a high bar for low-latency, cloud-based LLM inference.",
		"higress": "Higress is a cloud-native API gateway created inside Alibaba to address Tengine reload impact on long-lived connections and gaps in gRPC/Dubbo load balancing.",
		"huggingface": "The Hugging Face Inference API offers a fast way to explore thousands of models for many tasks, giving instant access to high-performance models for prototyping and ML experimentation.",
		"hunyuan": "A Tencent-developed LLM with strong Chinese writing, solid reasoning in complex contexts, and reliable task execution.",
		"infiniai": "Provides app developers with high-performance, easy-to-use, secure LLM services across the full workflow from model development to production deployment.",
		"internlm": "An open-source organization focused on large-model research and tooling, providing an efficient, easy-to-use platform that makes cutting-edge models and algorithms accessible.",
		"jina": "Founded in 2020, Jina AI is a leading search AI company. Its search stack includes vector models, rerankers, and small language models to build reliable, high-quality generative and multimodal search apps.",
		"kimicodingplan": "Kimi Code from Moonshot AI provides access to Kimi models including K2.5 for coding tasks.",
		"lmstudio": "LM Studio is a desktop app for developing and experimenting with LLMs on your computer.",
		"lobebase": "LobeBase is an LLM API gateway from the LobeHub team: one API key for Claude, GPT, Gemini, Grok, Qwen, GLM, Kimi, DeepSeek, MiniMax and MiMo models, each served through its official API format and billed at official prices.",
		"lobehub": "LobeHub Cloud uses official APIs to access AI models and bills usage in US dollars based on model tokens.",
		"longcat": "LongCat is a series of generative AI large models independently developed by Meituan. It is designed to enhance internal enterprise productivity and enable innovative applications through an efficient computational architecture and strong multimodal capabilities.",
		"magpie": "magpie is an LLM gateway: every model and subscription you have there is served on one endpoint.",
		"meta": "Meta builds AI models and products that help people connect, create, and get things done, including the Llama and Muse model families.",
		"minimax": "Founded in 2021, MiniMax builds general-purpose AI with multimodal foundation models, including trillion-parameter MoE text models, speech models, and vision models, along with apps like Hailuo AI.",
		"minimaxcodingplan": "MiniMax Token Plan provides access to MiniMax models including M4 and M3.1 Flash for coding tasks via a fixed-fee subscription.",
		"mistral": "Mistral offers advanced general, specialized, and research models for complex reasoning, multilingual tasks, and code generation, with function-calling for custom integrations.",
		"modelscope": "ModelScope is Alibaba Cloud’s model-as-a-service platform, offering a wide range of AI models and inference services.",
		"moonshot": "Moonshot, from Moonshot AI (Beijing Moonshot Technology), offers multiple NLP models for use cases like content creation, research, recommendations, and medical analysis, with strong long-context and complex generation support.",
		"nebius": "Nebius provides high-performance infrastructure for global AI innovators via large-scale GPU clusters and a vertically integrated cloud platform.",
		"newapi": "An open-source aggregation and routing platform for multiple AI services.",
		"novita": "Novita AI offers flexible, reliable, cost-effective APIs for LLMs and image generation. It supports models like Llama 3 and Mistral and provides scalable, developer-friendly APIs for generative AI startups.",
		"nvidia": "NVIDIA NIM provides containers for self-hosted, GPU-accelerated inference microservices across cloud, data centers, RTX AI PCs, and workstations for pre-trained and custom models.",
		"ollama": "Ollama offers models across code generation, math, multilingual processing, and chat, supporting both enterprise and local deployments.",
		"ollamacloud": "Ollama Cloud provides managed inference with out-of-the-box access to the Ollama model library and OpenAI-compatible APIs.",
		"openai": "OpenAI is a leading AI research lab whose GPT models advanced natural language processing, delivering high performance and strong value across research, business, and innovation.",
		"opencodecodingplan": "OpenCode Go is a $10/month subscription providing reliable access to curated open coding models: GLM, Kimi, MiMo, Qwen, MiniMax.",
		"opencodezen": "OpenCode Zen provides access to curated models from OpenAI, Anthropic, Moonshot, MiniMax, Zhipu, Qwen, and more via a single API key.",
		"openrouter": "OpenRouter provides access to many frontier models from OpenAI, Anthropic, LLaMA, and more, letting users pick the best model and price for their use case.",
		"perplexity": "Perplexity provides advanced chat models, including Llama 3.1 variants, for online and offline use and complex NLP workloads.",
		"ppio": "PPIO provides reliable, cost-effective open-model APIs, including DeepSeek, Llama, Qwen, and other leading models.",
		"qiniu": "Qiniu provides reliable, cost-effective real-time and batch AI inference services that are easy to use.",
		"qwen": "Qwen is Alibaba Cloud's large-scale language model with strong understanding and generation, covering Q&A, writing, opinion expression, and code across many domains.",
		"replicate": "Replicate runs open-source image models like FLUX and Stable Diffusion via a simple cloud API.",
		"sambanova": "SambaNova Cloud lets developers use top open-source models with extremely fast inference.",
		"search1api": "Search1API provides access to DeepSeek models with optional web connectivity, including standard and fast variants across multiple parameter sizes.",
		"sensenova": "SenseNova delivers efficient, easy-to-use full-stack LLM services backed by SenseTime infrastructure.",
		"siliconcloud": "SiliconCloud is a cost-effective GenAI cloud service built on strong open-source base models.",
		"spark": "iFLYTEK Spark provides powerful multilingual AI across domains, enabling innovations in smart hardware, healthcare, finance, and other verticals.",
		"stepfun": "Stepfun models offer leading multimodal and complex reasoning capabilities, with long-context understanding and powerful autonomous search orchestration.",
		"straico": "Straico simplifies AI integration by providing a unified workspace that brings together top text, image, and audio generative AI models, empowering marketers, entrepreneurs, and enthusiasts with seamless access to diverse AI tools.",
		"streamlake": "StreamLake is an enterprise-level model service and AI computing cloud platform, integrating high-performance model inference, low-cost model customization, and fully-managed services to help enterprises focus on AI application innovation without worrying about the complexity and cost of underlying computing resources.",
		"supergrok": "Access Grok models with your SuperGrok or X Premium subscription, no API key required.",
		"taichu": "A next-generation multimodal model from CASIA and the Wuhan Institute of AI, supporting multi-turn QA, writing, image generation, 3D understanding, and signal analysis with stronger cognition and creativity.",
		"tencentcloud": "LLM Knowledge Engine Atomic Power provides end-to-end knowledge QA for enterprises and developers, with modular services like document parsing, chunking, embeddings, and multi-turn rewriting to assemble custom AI solutions.",
		"togetherai": "Together AI delivers leading performance with innovative models, broad customization, rapid scaling, and straightforward deployment for enterprise needs.",
		"typesafe": "TypeSafe provides System One models that answer typed questions with calibrated probabilities for reliable application decisions.",
		"unsloth": "Unsloth is a framework for fine-tuning and running LLMs locally, exposing loaded GGUF models through an OpenAI-compatible API endpoint.",
		"upstage": "Upstage builds AI models for business needs, including Solar LLM and Document AI, with chat APIs that support function calling, translation, embeddings, and domain-specific use cases.",
		"v0": "v0 is a pair-programming assistant that turns natural-language ideas into code and UI for your project.",
		"vercelaigateway": "Vercel AI Gateway provides a unified API for 100+ models across OpenAI, Anthropic, Google, and more, with budgeting, usage monitoring, load balancing, and failover.",
		"vertexai": "Google's Gemini family is its most advanced general-purpose AI, built by Google DeepMind for multimodal use across text, code, images, audio, and video. It scales from data centers to mobile devices, improving efficiency and deployment flexibility.",
		"vllm": "vLLM is a fast, easy-to-use library for LLM inference and serving.",
		"volcengine": "ByteDance’s model service platform offers secure, feature-rich, cost-competitive model access plus end-to-end tooling for data, fine-tuning, inference, and evaluation.",
		"volcenginecodingplan": "Volcengine Coding Plan from ByteDance provides access to multiple coding models including Doubao-Seed-Code, GLM-4.7, DeepSeek-V3.2, and Kimi-K2.5 via a fixed-fee subscription.",
		"wenxin": "An enterprise all-in-one platform for foundation models and AI-native app development, offering end-to-end tooling for generative AI model and application workflows.",
		"xai": "xAI builds AI to accelerate scientific discovery, with a mission to deepen humanity’s understanding of the universe.",
		"xiaomimimo": "Xiaomi MiMo provides a conversational model service with an OpenAI-compatible API. The mimo-v2-flash model supports deep reasoning, streaming output, function calling, a 256K context window, and a maximum output of 128K.",
		"xinference": "Xorbits Inference (Xinference) is an open-source platform that simplifies running and integrating AI models. It lets you run open-source LLMs, embedding models, and multimodal models locally or in the cloud to build powerful AI apps.",
		"zenmux": "ZenMux is a unified AI aggregation platform that supports OpenAI, Anthropic, Google VertexAI, and more, with flexible routing to switch and manage models easily.",
		"zeroone": "01.AI drives a human-centered AI 2.0 revolution, using LLMs to create economic and social value and build new AI ecosystems and business models.",
		"zhipu": "ZhiPu AI provides an open platform for multimodal and language models across text processing, image understanding, and coding assistance."
	}
};
// src/catalog/snapshot.ts
const EXCLUDED = /* @__PURE__ */ new Set(["lobehub", "lobebase"]);
const providers$1 = getDefaultModelProviderList().filter((provider) => !EXCLUDED.has(provider.id)).map((provider) => ({
	...provider,
	enabled: provider.id === "deepseek"
}));
const providerIds = new Set(providers$1.map((provider) => provider.id));
const models = LOBE_DEFAULT_MODEL_LIST.filter((model) => providerIds.has(model.providerId));
const CATALOG = {
	source: {
		repo: "https://github.com/lobehub/lobehub/tree/main/packages/model-bank",
		commit: "npm:model-bank",
		generatedAt: (/* @__PURE__ */ new Date()).toISOString()
	},
	excluded: [...EXCLUDED],
	providers: providers$1,
	models,
	providerDescriptions: lobehub_provider_descriptions_default
};
const LABELS = lobehub_labels_default;
const types = {};
for (const model of models) types[String(model.type)] = (types[String(model.type)] ?? 0) + 1;
const SNAPSHOT_META = {
	commit: "npm:model-bank",
	providers: providers$1.length,
	models: models.length,
	types
};
const providerIndex = new Map(CATALOG.providers.map((provider) => [provider.id, provider]));
const modelIndex = /* @__PURE__ */ new Map();
for (const model of CATALOG.models) {
	const list = modelIndex.get(model.providerId);
	if (list === void 0) modelIndex.set(model.providerId, [model]);
	else list.push(model);
}
const modelById = /* @__PURE__ */ new Map();
for (const model of CATALOG.models) modelById.set(`${model.providerId}/${model.id}`, model);
function providerOf(id) {
	return providerIndex.get(id);
}
function catalogProviderIds() {
	return CATALOG.providers.map((provider) => provider.id);
}
function catalogModels() {
	return CATALOG.models;
}
function modelsOf(providerId) {
	return modelIndex.get(providerId) ?? [];
}
// src/lib/lobehub-adapters.ts
const PROVIDER_RUNTIME = {
	ai21: {
		"folder": "ai21",
		"baseURL": "https://api.ai21.com/studio/v1"
	},
	ai302: {
		"folder": "ai302",
		"baseURL": "https://api.302.ai/v1"
	},
	ai360: {
		"folder": "ai360",
		"baseURL": "https://api.360.cn/v1"
	},
	aihubmix: { "folder": "aihubmix" },
	akashchat: {
		"folder": "akashchat",
		"baseURL": "https://chatapi.akash.network/api/v1"
	},
	antgroup: {
		"folder": "antgroup",
		"baseURL": "https://api.ant-ling.com/v1"
	},
	anthropic: {
		"folder": "anthropic",
		"baseURL": "https://api.anthropic.com"
	},
	bailiancodingplan: {
		"folder": "bailianCodingPlan",
		"baseURL": "https://coding.dashscope.aliyuncs.com/v1"
	},
	azure: { "folder": "azureOpenai" },
	azureai: { "folder": "azureai" },
	baichuan: {
		"folder": "baichuan",
		"baseURL": "https://api.baichuan-ai.com/v1"
	},
	bedrock: { "folder": "bedrock" },
	bfl: { "folder": "bfl" },
	cerebras: {
		"folder": "cerebras",
		"baseURL": "https://api.cerebras.ai/v1"
	},
	chatgpt: { "folder": "chatGPT" },
	cloudflare: { "folder": "cloudflare" },
	cohere: {
		"folder": "cohere",
		"baseURL": "https://api.cohere.ai/compatibility/v1"
	},
	cometapi: {
		"folder": "cometapi",
		"baseURL": "https://api.cometapi.com/v1"
	},
	comfyui: { "folder": "comfyui" },
	deepseek: {
		"folder": "deepseek",
		"baseURL": "https://api.deepseek.com"
	},
	doubaospeech: { "folder": "doubaospeech" },
	elevenlabs: { "folder": "elevenlabs" },
	fal: { "folder": "fal" },
	fireworksai: {
		"folder": "fireworksai",
		"baseURL": "https://api.fireworks.ai/inference/v1"
	},
	fishaudio: { "folder": "fishaudio" },
	giteeai: {
		"folder": "giteeai",
		"baseURL": "https://ai.gitee.com/v1"
	},
	github: {
		"folder": "github",
		"baseURL": "https://models.github.ai/inference"
	},
	githubcopilot: { "folder": "githubCopilot" },
	google: {
		"folder": "google",
		"baseURL": "https://generativelanguage.googleapis.com/v1beta"
	},
	glmcodingplan: {
		"folder": "glmCodingPlan",
		"baseURL": "https://open.bigmodel.cn/api/coding/paas/v4"
	},
	groq: {
		"folder": "groq",
		"baseURL": "https://api.groq.com/openai/v1"
	},
	higress: { "folder": "higress" },
	huggingface: {
		"folder": "huggingface",
		"baseURL": "https://router.huggingface.co/v1"
	},
	hunyuan: {
		"folder": "hunyuan",
		"baseURL": "https://tokenhub.tencentmaas.com/v1"
	},
	infiniai: {
		"folder": "infiniai",
		"baseURL": "https://cloud.infini-ai.com/maas/v1"
	},
	internlm: {
		"folder": "internlm",
		"baseURL": "https://chat.intern-ai.org.cn/api/v1"
	},
	jina: {
		"folder": "jina",
		"baseURL": "https://deepsearch.jina.ai/v1"
	},
	kimicodingplan: { "folder": "kimiCodingPlan" },
	lmstudio: {
		"folder": "lmstudio",
		"baseURL": "http://127.0.0.1:1234/v1"
	},
	lobebase: { "folder": "lobebase" },
	lobehub: { "folder": "lobehub" },
	longcat: {
		"folder": "longcat",
		"baseURL": "https://api.longcat.chat/openai/v1"
	},
	magpie: { "folder": "magpie" },
	meta: {
		"folder": "meta",
		"baseURL": "https://api.meta.ai/v1"
	},
	minimax: {
		"folder": "minimax",
		"baseURL": "https://api.minimax.io/anthropic"
	},
	minimaxcodingplan: {
		"folder": "minimaxCodingPlan",
		"baseURL": "https://api.minimaxi.com/v1"
	},
	mistral: {
		"folder": "mistral",
		"baseURL": "https://api.mistral.ai/v1"
	},
	modelscope: {
		"folder": "modelscope",
		"baseURL": "https://api-inference.modelscope.cn/v1"
	},
	moonshot: {
		"folder": "moonshot",
		"baseURL": "https://api.moonshot.ai/v1"
	},
	nebius: {
		"folder": "nebius",
		"baseURL": "https://api.studio.nebius.com/v1"
	},
	newapi: { "folder": "newapi" },
	novita: {
		"folder": "novita",
		"baseURL": "https://api.novita.ai/v3/openai"
	},
	nvidia: {
		"folder": "nvidia",
		"baseURL": "https://integrate.api.nvidia.com/v1"
	},
	ollama: { "folder": "ollama" },
	ollamacloud: {
		"folder": "ollamacloud",
		"baseURL": "https://ollama.com/v1"
	},
	opencodecodingplan: { "folder": "opencodeCodingPlan" },
	opencodezen: { "folder": "opencodeZen" },
	openai: {
		"folder": "openai",
		"baseURL": "https://api.openai.com/v1"
	},
	openrouter: {
		"folder": "openrouter",
		"baseURL": "https://openrouter.ai/api/v1"
	},
	perplexity: {
		"folder": "perplexity",
		"baseURL": "https://api.perplexity.ai"
	},
	ppio: {
		"folder": "ppio",
		"baseURL": "https://api.ppinfra.com/v3/openai"
	},
	qiniu: {
		"folder": "qiniu",
		"baseURL": "https://openai.qiniu.com/v1"
	},
	qwen: {
		"folder": "qwen",
		"baseURL": "https://dashscope.aliyuncs.com/compatible-mode/v1"
	},
	replicate: { "folder": "replicate" },
	router: { "folder": "newapi" },
	sambanova: {
		"folder": "sambanova",
		"baseURL": "https://api.sambanova.ai/v1"
	},
	search1api: {
		"folder": "search1api",
		"baseURL": "https://api.search1api.com/v1"
	},
	sensenova: {
		"folder": "sensenova",
		"baseURL": "https://token.sensenova.cn/v1"
	},
	siliconcloud: {
		"folder": "siliconcloud",
		"baseURL": "https://api.siliconflow.cn/v1"
	},
	spark: {
		"folder": "spark",
		"baseURL": "https://spark-api-open.xf-yun.com/v1"
	},
	stepfun: {
		"folder": "stepfun",
		"baseURL": "https://api.stepfun.com/v1"
	},
	straico: {
		"folder": "straico",
		"baseURL": "https://api.straico.com/v0"
	},
	streamlake: {
		"folder": "streamlake",
		"baseURL": "https://wanqing.streamlakeapi.com/api/gateway/v1/endpoints"
	},
	supergrok: {
		"folder": "superGrok",
		"baseURL": "https://api.x.ai/v1"
	},
	taichu: {
		"folder": "taichu",
		"baseURL": "https://cloud.zidongtaichu.com/maas/v1"
	},
	tencentcloud: {
		"folder": "tencentcloud",
		"baseURL": "https://api.lkeap.cloud.tencent.com/v1"
	},
	togetherai: {
		"folder": "togetherai",
		"baseURL": "https://api.together.xyz/v1"
	},
	typesafe: {
		"folder": "typesafe",
		"baseURL": "https://api.typesafe.ai/v1"
	},
	unsloth: {
		"folder": "unsloth",
		"baseURL": "http://127.0.0.1:8888/v1"
	},
	upstage: {
		"folder": "upstage",
		"baseURL": "https://api.upstage.ai/v1/solar"
	},
	v0: {
		"folder": "v0",
		"baseURL": "https://api.v0.dev/v1"
	},
	vercelaigateway: {
		"folder": "vercelaigateway",
		"baseURL": "https://ai-gateway.vercel.sh/v1"
	},
	vllm: {
		"folder": "vllm",
		"baseURL": "http://localhost:8000/v1"
	},
	volcengine: {
		"folder": "volcengine",
		"baseURL": "https://ark.cn-beijing.volces.com/api/v3"
	},
	volcenginecodingplan: {
		"folder": "volcengineCodingPlan",
		"baseURL": "https://ark.cn-beijing.volces.com/api/coding/v3"
	},
	wenxin: {
		"folder": "wenxin",
		"baseURL": "https://qianfan.baidubce.com/v2"
	},
	xai: {
		"folder": "xai",
		"baseURL": "https://api.x.ai/v1"
	},
	xiaomimimo: {
		"folder": "xiaomimimo",
		"baseURL": "https://api.xiaomimimo.com/v1"
	},
	xinference: {
		"folder": "xinference",
		"baseURL": "http://localhost:9997/v1"
	},
	zenmux: { "folder": "zenmux" },
	zeroone: {
		"folder": "zeroone",
		"baseURL": "https://api.lingyiwanwu.com/v1"
	},
	zhipu: {
		"folder": "zhipu",
		"baseURL": "https://open.bigmodel.cn/api/paas/v4"
	}
};
const LOCAL_PROVIDERS = /* @__PURE__ */ new Set([
	"ollama",
	"lmstudio",
	"unsloth",
	"vllm",
	"xinference",
	"comfyui"
]);
const DEFAULT_BASE_URL_OVERRIDES = {
	aihubmix: "https://aihubmix.com/v1",
	minimax: "https://api.minimaxi.com/v1",
	moonshot: "https://api.moonshot.cn/v1",
	ollama: "http://127.0.0.1:11434/v1",
	zenmux: "https://zenmux.ai/api/v1"
};
function usablePlaceholder(value) {
	if (typeof value !== "string") return void 0;
	const trimmed = value.trim();
	if (!/^https?:\/\//iu.test(trimmed) || /[{}]|\byour\.|example\.com|YOUR_/u.test(trimmed)) return void 0;
	return URL.canParse(trimmed) ? trimmed.replace(/\/+$/u, "") : void 0;
}
function defaultBaseURL(providerId) {
	const override = DEFAULT_BASE_URL_OVERRIDES[providerId];
	if (override !== void 0) return override;
	const runtime = PROVIDER_RUNTIME[providerId]?.baseURL;
	if (runtime !== void 0) return runtime;
	const proxyUrl = providerOf(providerId)?.settings?.proxyUrl;
	return usablePlaceholder(proxyUrl !== null && typeof proxyUrl === "object" && !Array.isArray(proxyUrl) ? proxyUrl.placeholder : void 0);
}
function routeDefaultBaseURL(routeKey, configurableProviders) {
	const baseURL = configurableProviders.find((provider) => provider.provider === routeKey)?.defaultBaseURL?.trim();
	return baseURL === void 0 || baseURL.length === 0 ? void 0 : baseURL;
}
function resolveDefaultBaseURL(providerId, routeKey, configurableProviders) {
	return defaultBaseURL(providerId) ?? (routeKey === void 0 ? void 0 : routeDefaultBaseURL(routeKey, configurableProviders));
}
function providerRequiresApiKey(providerId) {
	return !LOCAL_PROVIDERS.has(providerId);
}
function providerSupportsChat(providerId) {
	return modelsOf(providerId).some((model) => model.type === "chat");
}
function providerSettings(provider) {
	const settings = provider.settings ?? {};
	const string = (key) => typeof settings[key] === "string" ? settings[key] : void 0;
	const bool = (key) => typeof settings[key] === "boolean" ? settings[key] : void 0;
	return {
		authType: string("authType"),
		sdkType: string("sdkType"),
		checkMode: string("checkMode"),
		supportResponsesApi: bool("supportResponsesApi"),
		defaultShowBrowserRequest: bool("defaultShowBrowserRequest"),
		disableBrowserRequest: bool("disableBrowserRequest"),
		showModelFetcher: bool("showModelFetcher"),
		showAddNewModel: bool("showAddNewModel"),
		modelEditable: bool("modelEditable"),
		showDeployName: bool("showDeployName"),
		showChecker: bool("showChecker"),
		showApiKey: bool("showApiKey")
	};
}
function isOAuthProvider(providerId) {
	const provider = providerOf(providerId);
	return provider !== void 0 && providerSettings(provider).authType === "oauthDeviceFlow";
}
// src/server/routes/catalog.get.ts
const getCatalog = defineEventHandler(() => {
	return {
		snapshot: {
			...CATALOG,
			providers: CATALOG.providers.map((provider) => {
				const endpoint = defaultBaseURL(provider.id);
				return endpoint === void 0 ? provider : {
					...provider,
					defaultBaseURL: endpoint
				};
			})
		},
		labels: LABELS,
		meta: SNAPSHOT_META
	};
});
// src/lib/oauth-providers.ts
/** LobeHub OAuth device-flow providers and the pi-ai catalog routes that carry their native auth. */
const OAUTH_ROUTE_KEYS = {
	chatgpt: "openai-codex",
	githubcopilot: "github-copilot",
	supergrok: "xai"
};
function oauthRouteKeyFor(providerId) {
	return OAUTH_ROUTE_KEYS[providerId];
}
function lobeProviderIdForOAuthRoute(routeKey) {
	return Object.entries(OAUTH_ROUTE_KEYS).find(([, route]) => route === routeKey)?.[0];
}
function isOAuthProviderId(providerId) {
	return OAUTH_ROUTE_KEYS[providerId] !== void 0;
}
function oauthCredentialKey(routeKey) {
	return `llm-pi-ai/${routeKey}`;
}
// src/lib/official-deepseek.ts
/** DSH ships this provider itself; this plugin only configures its official API-key credential. */
const OFFICIAL_DEEPSEEK_PROVIDER_ID = "deepseek";
const OFFICIAL_DEEPSEEK_ROUTE_KEY = "deepseek-official";
const OFFICIAL_DEEPSEEK_API_KEY_REF = "DEEPSEEK_API_KEY";
function isOfficialDeepSeek(providerId) {
	return providerId === OFFICIAL_DEEPSEEK_PROVIDER_ID;
}
// src/storage/state-store.ts
function emptyState(now = (/* @__PURE__ */ new Date()).toISOString()) {
	return {
		version: 1,
		providers: {},
		importedProfiles: {},
		createdAt: now,
		updatedAt: now
	};
}
function isRecord$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validateState(value) {
	if (!isRecord$1(value) || value.version !== 1) throw new Error("Unified provider state has an unsupported version");
	if (!isRecord$1(value.providers)) throw new Error("Unified provider state has no providers map");
	if (!isRecord$1(value.importedProfiles)) throw new Error("Unified provider state has no importedProfiles map");
	if (typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") throw new Error("Unified provider state has no timestamps");
	for (const [id, provider] of Object.entries(value.providers)) {
		if (!isRecord$1(provider)) throw new Error(`Unified provider state for ${id} is not an object`);
		if (provider.modelOverrides !== void 0 && !isRecord$1(provider.modelOverrides)) throw new Error(`Unified provider state for ${id} has an invalid modelOverrides map`);
		if (provider.customModels !== void 0 && !isRecord$1(provider.customModels)) throw new Error(`Unified provider state for ${id} has an invalid customModels map`);
	}
}
var UnifiedStateStore = class {
	filePath;
	state = null;
	queue = Promise.resolve();
	constructor(filePath) {
		this.filePath = filePath;
	}
	async load() {
		if (this.state !== null) return this.state;
		try {
			const raw = await readFile(this.filePath, "utf8");
			const parsed = JSON.parse(raw);
			validateState(parsed);
			this.state = parsed;
		} catch (error) {
			if ((isRecord$1(error) ? error.code : void 0) === "ENOENT") this.state = emptyState();
			else throw new Error(`无法读取统一服务商状态：${error instanceof Error ? error.message : String(error)}`);
		}
		return this.state;
	}
	get current() {
		if (this.state === null) throw new Error("Unified provider state is not loaded");
		return this.state;
	}
	async transact(mutate) {
		const previous = this.queue;
		let resolveQueue = () => {};
		this.queue = new Promise((resolve) => {
			resolveQueue = resolve;
		});
		await previous;
		try {
			const state = await this.load();
			const draft = structuredClone(state);
			const result = mutate(draft);
			draft.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
			await this.write(draft);
			this.state = draft;
			return result;
		} finally {
			resolveQueue();
		}
	}
	async write(state) {
		await mkdir(dirname(this.filePath), { recursive: true });
		const temporary = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
		await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, "utf8");
		try {
			await rename(temporary, this.filePath);
		} catch (error) {
			await rm(temporary, { force: true });
			throw error;
		}
	}
};
function defaultApiKeyRef(routeKey) {
	return `${routeKey.toUpperCase().replace(/[^A-Z0-9]+/gu, "_").replace(/^_+|_+$/gu, "")}_API_KEY`;
}
function providerRouteKey(providerId, provider) {
	if (providerId === "deepseek" && (provider?.routeKey === void 0 || provider.routeKey === "lobe-deepseek")) return "deepseek-official";
	return provider?.routeKey ?? oauthRouteKeyFor(providerId) ?? `lobe-${providerId}`;
}
// src/utils/provider-models.ts
function providerModels(providerId, userState) {
	const models = /* @__PURE__ */ new Map();
	for (const model of modelsOf(providerId)) models.set(model.id, model);
	for (const model of Object.values(userState?.customModels ?? {})) if (models.has(model.id)) models.set(model.id, {
		...models.get(model.id),
		...model,
		providerId
	});
	else models.set(model.id, {
		...model,
		providerId
	});
	return [...models.values()];
}
function isModelEnabled(providerState, model) {
	return providerState?.modelOverrides?.[model.id]?.enabled ?? model.enabled ?? false;
}
function enabledModels(providerId, userState, type) {
	return providerModels(providerId, userState).filter((model) => (type === void 0 || model.type === type) && isModelEnabled(userState, model));
}
// src/utils/provider-protocol.ts
function protocolForProvider(provider) {
	const sdk = typeof provider.settings?.sdkType === "string" ? provider.settings.sdkType : void 0;
	if (sdk === "anthropic") return "anthropic-messages";
	if (sdk === "google") return "google-generative-ai";
	if (sdk === "openai" || sdk === "router" || sdk === "ollama" || sdk === "huggingface") return "openai-completions";
	if (provider.id === "openai" || provider.id === "lmstudio" || provider.id === "unsloth" || provider.id === "vllm" || provider.id === "typesafe" || provider.id === "vercelaigateway" || provider.id === "opencodezen" || provider.id === "opencodecodingplan") return "openai-completions";
	if (provider.id === "vertexai") return "google-generative-ai";
}
function supportsProviderHeaders(provider) {
	return provider.id !== "deepseek" && provider.id !== "neartoken" && !isOAuthProviderId(provider.id) && provider.settings?.authType !== "oauthDeviceFlow" && protocolForProvider(provider) !== void 0;
}
// src/lib/pi-ai-profiles.ts
function descriptorFor(ctx) {
	const settings = ctx.get("settings");
	if (settings === void 0) return void 0;
	return settings.describe().find((descriptor) => descriptor.ns === "llm-pi-ai");
}
function readPiAiProfiles(ctx) {
	const descriptor = descriptorFor(ctx);
	if (descriptor === void 0) return { profiles: {} };
	const value = descriptor.value;
	if (typeof value !== "object" || value === null || Array.isArray(value)) return {
		profiles: {},
		revision: descriptor.revision
	};
	const rawProviders = value.providers;
	if (typeof rawProviders !== "object" || rawProviders === null || Array.isArray(rawProviders)) return {
		profiles: {},
		revision: descriptor.revision
	};
	return {
		profiles: Object.fromEntries(Object.entries(rawProviders).filter(([, value]) => typeof value === "object" && value !== null && !Array.isArray(value))),
		revision: descriptor.revision
	};
}
async function writePiAiProfile(ctx, routeKey, profile) {
	const settings = ctx.get("settings");
	if (settings === void 0) throw new Error("设置服务不可用，无法写入 DSH 模型配置");
	for (let attempt = 0; attempt < 3; attempt++) {
		const descriptor = descriptorFor(ctx);
		if (descriptor === void 0) throw new Error("找不到 DSH 的 llm-pi-ai 配置");
		try {
			await settings.mutate("llm-pi-ai", [{
				op: "set",
				path: ["providers", routeKey],
				value: stripUndefined(profile)
			}], descriptor.revision);
			return;
		} catch (error) {
			if (attempt === 2) throw error;
		}
	}
}
async function removePiAiProfile(ctx, routeKey) {
	const settings = ctx.get("settings");
	if (settings === void 0) throw new Error("设置服务不可用，无法删除 DSH 模型配置");
	for (let attempt = 0; attempt < 3; attempt++) {
		const descriptor = descriptorFor(ctx);
		if (descriptor === void 0) return;
		if (!(routeKey in readPiAiProfiles(ctx).profiles)) return;
		try {
			await settings.mutate("llm-pi-ai", [{
				op: "unset",
				path: ["providers", routeKey]
			}], descriptor.revision);
			return;
		} catch (error) {
			if (attempt === 2) throw error;
		}
	}
}
function stripUndefined(value) {
	return JSON.parse(JSON.stringify(value));
}
const REASONING_LEVELS = [
	"off",
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh",
	"max"
];
const DEFAULT_REASONING_EFFORTS = {
	off: null,
	low: "low",
	medium: "medium",
	high: "high"
};
function reasoningEffortsForModel(model) {
	const stored = model.reasoningEfforts;
	if (stored === false) return false;
	if (stored !== null && typeof stored === "object" && !Array.isArray(stored)) {
		const efforts = {};
		let hasEnabled = false;
		for (const level of REASONING_LEVELS) {
			const value = stored[level];
			if (level === "off") {
				if (value === null) efforts.off = null;
				continue;
			}
			if (typeof value === "string" && value.trim().length > 0) {
				efforts[level] = value.trim();
				hasEnabled = true;
			}
		}
		if (hasEnabled) return efforts;
	}
	if (model.abilities?.reasoning === true) return { ...DEFAULT_REASONING_EFFORTS };
	if (model.abilities?.reasoning === false) return false;
}
function mapChatModelToPiAiProfile(model) {
	const abilities = model.abilities ?? {};
	const input = ["text"];
	if (abilities.vision === true) input.push("image");
	const reasoningEfforts = reasoningEffortsForModel(model);
	return {
		id: model.id,
		name: model.displayName,
		...typeof model.contextWindowTokens === "number" ? { contextWindow: model.contextWindowTokens } : {},
		...typeof model.maxOutput === "number" ? { maxTokens: model.maxOutput } : {},
		input,
		...reasoningEfforts === void 0 ? {} : { reasoningEfforts }
	};
}
function providerAiProtocol(provider, state) {
	const protocol = protocolForProvider(provider);
	if (protocol === "openai-completions" && state?.config?.enableResponseApi === true) return "openai-responses";
	return protocol;
}
function buildChatProfile(provider, state, fallbackBaseURL) {
	if (provider.id === "deepseek") return void 0;
	const routeKey = providerRouteKey(provider.id, state);
	const models = enabledModels(provider.id, state, "chat");
	if (models.length === 0) return void 0;
	const models_ = models.map(mapChatModelToPiAiProfile);
	if (isOAuthProvider(provider.id)) return {
		displayName: provider.name,
		models: models_
	};
	const api = providerAiProtocol(provider, state);
	const baseURL = (typeof state?.config?.baseURL === "string" && state.config.baseURL.length > 0 ? state.config.baseURL : void 0) ?? defaultBaseURL(provider.id) ?? fallbackBaseURL;
	if (api === void 0 || baseURL === void 0) return void 0;
	const apiKeyEnv = typeof state?.apiKeyRef === "string" && state.apiKeyRef.length > 0 ? state.apiKeyRef : defaultApiKeyRef(routeKey);
	const headers = supportsProviderHeaders(provider) ? publicProviderHeaders(state?.config?.headers) : {};
	return {
		displayName: provider.name,
		...Object.keys(headers).length > 0 ? { headers } : {},
		apiKeyEnv,
		api,
		baseURL,
		models: models_
	};
}
// src/utils/paths.ts
function resolveUnifiedProviderStatePath(env = process.env) {
	const raw = env.DSH_HOME?.trim();
	const base = raw === void 0 || raw === "" ? join(homedir(), ".dsh") : raw === "~" ? homedir() : raw.startsWith("~/") || raw.startsWith("~\\") ? join(homedir(), raw.slice(2)) : resolve(raw);
	return join(base, "state", "unified-provider", "state.json");
}
// src/utils/service.ts
function defineService(service) {
	return service;
}
// src/service/speech.ts
var SpeechRequestError = class extends Error {
	code;
	constructor(code, message) {
		super(message);
		this.code = code;
	}
};
let speechTranscriptionError;
function loadSpeechTranscriptionError() {
	speechTranscriptionError ??= import("@deepseek-ai/dsh-experimental-speech-to-text").then((module) => module.SpeechTranscriptionError, (cause) => {
		speechTranscriptionError = void 0;
		throw new Error("Speech transcription is unavailable: install @deepseek-ai/dsh-experimental-speech-to-text or the official voice-input bundle to enable speech input.", { cause });
	});
	return speechTranscriptionError;
}
function recordingSeconds(audio) {
	const bytes = Buffer.from(audio.buffer, audio.byteOffset, audio.byteLength);
	if (bytes.length < 44 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") throw new SpeechRequestError("invalid-audio", "The speech input is not a WAV recording");
	const sampleRate = bytes.readUInt32LE(24);
	const channels = bytes.readUInt16LE(22);
	const bits = bytes.readUInt16LE(34);
	if (sampleRate <= 0 || channels <= 0 || bits <= 0) throw new SpeechRequestError("invalid-audio", "The WAV header is incomplete");
	return (bytes.length - 44) / (sampleRate * channels * (bits / 8));
}
function errorForStatus(status) {
	return new SpeechRequestError(status === 401 || status === 403 ? "api-key-invalid" : status === 429 ? "rate-limited" : status === 408 || status === 504 ? "timeout" : status === 503 ? "service-unavailable" : status === 400 || status === 415 || status === 422 ? "invalid-audio" : "service-error", `OpenAI-compatible speech transcription answered ${status}`);
}
/**
* Transcribe one complete recording through an OpenAI-compatible
* `/audio/transcriptions` endpoint. The language hint is passed only when the
* selected provider advertises it (the speech service passes `auto` otherwise).
*/
async function transcribeOpenAiSpeech(endpoint, input, signal) {
	try {
		return await requestTranscription(endpoint, input, signal);
	} catch (error) {
		if (!(error instanceof SpeechRequestError)) throw error;
		throw new (await (loadSpeechTranscriptionError()))(error.code, error.message);
	}
}
async function requestTranscription(endpoint, input, signal) {
	const started = performance.now();
	const audioSeconds = recordingSeconds(input.audio);
	const url = `${endpoint.baseURL.replaceAll(/\/+$/gu, "")}/audio/transcriptions`;
	const form = new FormData();
	form.append("file", new Blob([Buffer.from(input.audio)], { type: "audio/wav" }), "recording.wav");
	form.append("model", endpoint.modelId);
	form.append("response_format", "json");
	if (input.language.length > 0 && input.language !== "auto") form.append("language", input.language);
	const timeout = AbortSignal.timeout(12e4);
	const headers = new Headers(normalizeProviderHeaders(endpoint.headers ?? {}));
	let response;
	try {
		if (endpoint.apiKey) headers.set("authorization", `Bearer ${endpoint.apiKey}`);
		response = await fetch(url, {
			method: "POST",
			headers,
			redirect: "error",
			body: form,
			signal: AbortSignal.any([signal, timeout])
		});
	} catch (cause) {
		if (signal.aborted) throw cause;
		if (timeout.aborted) throw new SpeechRequestError("timeout", "The speech transcription request timed out");
		throw new SpeechRequestError("service-unavailable", "Speech transcription request failed");
	}
	if (!response.ok) {
		await response.body?.cancel();
		throw errorForStatus(response.status);
	}
	const text = await response.text();
	let payload;
	try {
		payload = JSON.parse(text);
	} catch {
		throw new SpeechRequestError("service-error", "Speech transcription returned a non-JSON response");
	}
	if (typeof payload !== "object" || payload === null || typeof payload.text !== "string") throw new SpeechRequestError("service-error", "Speech transcription response has no text field");
	return {
		text: payload.text,
		audioSeconds,
		inferenceSeconds: (performance.now() - started) / 1e3
	};
}
// src/service/providers.ts
const apiKeyRefName = /^[A-Za-z_]\w*$/u;
function asCredentialRef(value) {
	if (!apiKeyRefName.test(value)) throw new Error(`无效的凭据引用：${value}`);
	return value;
}
function profileModels(profile) {
	return new Map((profile.models ?? []).map((model) => [model.id, model]));
}
function modelCardFromInfo(providerId, info, profileModel) {
	const abilities = {};
	if (info.inputModalities?.includes("image")) abilities.vision = true;
	if (profileModel?.reasoningEfforts !== void 0) abilities.reasoning = profileModel.reasoningEfforts !== false;
	return {
		id: info.id,
		providerId,
		type: "chat",
		displayName: info.name || profileModel?.name || info.id,
		...info.description === void 0 ? {} : { description: info.description },
		...profileModel?.contextWindow === void 0 ? {} : { contextWindowTokens: profileModel.contextWindow },
		...profileModel?.maxTokens === void 0 ? {} : { maxOutput: profileModel.maxTokens },
		...profileModel?.reasoningEfforts === void 0 ? {} : { reasoningEfforts: profileModel.reasoningEfforts },
		...Object.keys(abilities).length > 0 ? { abilities } : {},
		enabled: true
	};
}
function providerIdForImportedRoute(routeKey) {
	const oauthProviderId = lobeProviderIdForOAuthRoute(routeKey);
	if (oauthProviderId !== void 0) return oauthProviderId;
	if (providerOf(routeKey) !== void 0) return routeKey;
	if (routeKey.startsWith("lobe-") && providerOf(routeKey.slice(5)) !== void 0) return routeKey.slice(5);
}
function comparableProvider(provider) {
	if (provider === void 0) return void 0;
	const { updatedAt: _updatedAt, ...rest } = provider;
	return rest;
}
function applyProfileModel(base, profileModel) {
	const next = { ...base };
	if (profileModel.name !== void 0) next.displayName = profileModel.name;
	if (profileModel.contextWindow !== void 0) next.contextWindowTokens = profileModel.contextWindow;
	if (profileModel.maxTokens !== void 0) next.maxOutput = profileModel.maxTokens;
	if (profileModel.input !== void 0 || profileModel.reasoningEfforts !== void 0) {
		const abilities = { ...base.abilities ?? {} };
		if (profileModel.input !== void 0) abilities.vision = profileModel.input.includes("image");
		if (profileModel.reasoningEfforts !== void 0) abilities.reasoning = profileModel.reasoningEfforts !== false;
		next.abilities = abilities;
	}
	if (profileModel.reasoningEfforts !== void 0) next.reasoningEfforts = profileModel.reasoningEfforts;
	return next;
}
function profileConfig(profile, previous, fallbackBaseURL) {
	const config = { ...previous };
	const baseURL = profile.baseURL ?? fallbackBaseURL;
	if (baseURL) config.baseURL = baseURL;
	else delete config.baseURL;
	const headers = publicProviderHeaders(profile.headers);
	if (Object.keys(headers).length > 0) config.headers = headers;
	else delete config.headers;
	return config;
}
function mergeProfiles(existing, desired) {
	if (existing === void 0) return desired;
	const existingModels = new Map((existing.models ?? []).map((model) => [model.id, model]));
	const merged = {
		...existing,
		...desired,
		models: desired.models?.map((model) => ({
			...existingModels.get(model.id) ?? {},
			...model
		}))
	};
	if (hasProtectedHeaders(existing.headers)) {
		if (desired.baseURL !== existing.baseURL) throw new ProviderHeaderError("请先在 DSH 模型配置中处理受保护的请求头");
		merged.headers = existing.headers;
	} else if (!desired.headers && desired.api) delete merged.headers;
	return merged;
}
const oauthAttempts = /* @__PURE__ */ new Map();
var ProviderRuntime = class {
	ctx;
	store;
	startup;
	disposed = false;
	offSettings;
	reconcileQueue = Promise.resolve();
	knownProfileRoutes = /* @__PURE__ */ new Set();
	speechRegistrations = /* @__PURE__ */ new Map();
	speechSync = Promise.resolve();
	constructor(ctx, statePath) {
		this.ctx = ctx;
		this.store = new UnifiedStateStore(statePath);
	}
	start() {
		if (this.startup === void 0) this.startup = this.initialize().catch((error) => {
			throw error;
		});
		return this.startup;
	}
	async dispose() {
		this.disposed = true;
		this.offSettings?.();
		this.offSettings = void 0;
		for (const entry of [...this.speechRegistrations.values()]) try {
			await entry.dispose();
		} catch {}
		this.speechRegistrations.clear();
	}
	async initialize() {
		await this.store.load();
		await this.migrateDeepSeekToOfficial();
		await this.reconcileOfficialProfiles();
		this.knownProfileRoutes = new Set(Object.keys(readPiAiProfiles(this.ctx).profiles));
		this.offSettings = this.ctx.on("settings/document-updated", (ns) => {
			if (ns === "llm-pi-ai") this.scheduleReconcile();
		});
		this.ctx.on("internal/service", (service) => {
			if (service === "speechToText") this.syncSpeechProviders();
		});
	}
	/** DeepSeek is DSH's own provider (`deepseek-official`); switch legacy lobe-deepseek state to its official API-key credential. */
	async migrateDeepSeekToOfficial() {
		const previous = this.store.current.providers[OFFICIAL_DEEPSEEK_PROVIDER_ID];
		if (previous === void 0) return;
		const legacyRoute = previous.routeKey === void 0 ? "lobe-deepseek" : previous.routeKey;
		if (legacyRoute !== "deepseek-official" && legacyRoute.startsWith("lobe-")) await removePiAiProfile(this.ctx, legacyRoute);
		const legacyRef = previous.apiKeyRef ?? defaultApiKeyRef(legacyRoute);
		if (legacyRef !== "DEEPSEEK_API_KEY") try {
			if (!(await this.ctx.credentials.describe(asCredentialRef("DEEPSEEK_API_KEY"))).configured) {
				const source = await this.ctx.credentials.resolve(asCredentialRef(legacyRef));
				if (source?.value !== void 0 && source.value.length > 0) await this.ctx.credentials.set(asCredentialRef(OFFICIAL_DEEPSEEK_API_KEY_REF), source.value);
			}
		} catch {}
		if (previous.routeKey !== "deepseek-official" || previous.apiKeyRef !== "DEEPSEEK_API_KEY") await this.store.transact((draft) => {
			const current = draft.providers[OFFICIAL_DEEPSEEK_PROVIDER_ID];
			if (current === void 0) return;
			current.routeKey = OFFICIAL_DEEPSEEK_ROUTE_KEY;
			current.apiKeyRef = OFFICIAL_DEEPSEEK_API_KEY_REF;
			current.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
		});
	}
	syncSpeechProviders() {
		this.speechSync = this.speechSync.then(() => this.reconcileSpeechProviders()).catch((error) => {
			this.ctx.logger?.warn?.(`[dsh-unified-provider] 同步 ASR 提供方失败：${error === void 0 ? "" : Error.isError(error) ? error.message : String(error)}`);
		});
		return this.speechSync;
	}
	async reconcileSpeechProviders() {
		if (this.disposed) return;
		const speech = this.ctx.get("speechToText");
		if (speech === void 0) {
			for (const entry of [...this.speechRegistrations.values()]) try {
				await entry.dispose();
			} catch {}
			this.speechRegistrations.clear();
			return;
		}
		const desired = /* @__PURE__ */ new Map();
		for (const [providerId, providerState] of Object.entries(this.store.current.providers)) {
			const provider = this.providerDefinition(providerId);
			if (provider === void 0 || protocolForProvider(provider) !== "openai-completions") continue;
			if (!(providerState.enabled ?? provider.enabled === true)) continue;
			if (this.providerNeedsApiKey(providerId) && !await this.hasConfiguredCredential(providerId)) continue;
			for (const model of enabledModels(providerId, providerState, "asr")) {
				const id = `dsh-unified-provider:asr:${providerId}:${model.id}`;
				const info = {
					id,
					name: `${provider.name} · ${model.displayName || model.id}`,
					location: "cloud",
					languages: [
						"auto",
						"zh",
						"en",
						"ja",
						"ko",
						"fr",
						"de",
						"es"
					]
				};
				desired.set(id, {
					signature: JSON.stringify(info),
					provider: {
						info,
						transcribe: (input, signal) => this.transcribeAsr(providerId, model.id, input, signal)
					}
				});
			}
		}
		for (const [id, entry] of [...this.speechRegistrations]) {
			if (desired.get(id)?.signature === entry.signature) continue;
			try {
				await entry.dispose();
			} catch {}
			this.speechRegistrations.delete(id);
		}
		for (const [id, next] of desired) {
			if (this.speechRegistrations.has(id)) continue;
			try {
				const dispose = speech.register(next.provider);
				this.speechRegistrations.set(id, {
					signature: next.signature,
					dispose
				});
				this.ctx.logger?.info?.(`[dsh-unified-provider] registered speech provider ${id}`);
			} catch (error) {
				this.ctx.logger?.warn?.(`[dsh-unified-provider] 注册 ASR 提供方 ${id} 失败：${error instanceof Error ? error.message : String(error)}`);
			}
		}
	}
	async transcribeAsr(providerId, modelId, input, signal) {
		const state = this.store.current.providers[providerId];
		const provider = this.providerDefinition(providerId);
		if (provider === void 0 || !(state?.enabled ?? provider.enabled === true)) throw new Error("ASR 服务商已停用");
		const configured = typeof state.config?.baseURL === "string" ? state.config.baseURL : void 0;
		const baseURL = configured !== void 0 && configured.length > 0 ? configured : this.defaultBaseURLFor(providerId);
		if (baseURL === void 0) throw new Error("请先填写 ASR 服务商的 API 地址");
		const apiKey = this.providerNeedsApiKey(providerId) ? await this.resolvedApiKey(providerId) : void 0;
		if (!isDeepStrictEqual(state, this.store.current.providers[providerId])) throw new Error("ASR 服务商配置已变更，请重新尝试");
		return transcribeOpenAiSpeech({
			baseURL,
			headers: supportsProviderHeaders(provider) ? publicProviderHeaders(state.config?.headers) : {},
			...apiKey === void 0 || apiKey.length === 0 ? {} : { apiKey },
			modelId
		}, input, signal);
	}
	scheduleReconcile() {
		this.reconcileQueue = this.reconcileQueue.then(() => this.reconcileOfficialProfiles()).catch((error) => {
			this.ctx.logger?.warn?.(`[dsh-unified-provider] 同步 DSH 模型配置失败：${error instanceof Error ? error.message : String(error)}`);
		});
	}
	routeOwners(state) {
		const owners = /* @__PURE__ */ new Map();
		for (const [providerId, providerState] of Object.entries(state.providers)) owners.set(providerRouteKey(providerId, providerState), providerId);
		for (const imported of Object.values(state.importedProfiles)) owners.set(imported.routeKey, imported.providerId);
		return owners;
	}
	async importOfficialProfiles() {
		const { profiles } = readPiAiProfiles(this.ctx);
		const state = this.store.current;
		const owners = this.routeOwners(state);
		const pendingRoutes = Object.keys(profiles).filter((routeKey) => state.importedProfiles[routeKey] === void 0 && !owners.has(routeKey));
		if (pendingRoutes.length === 0) return;
		const configurableProviders = this.ctx.llm.listConfigurableProviders();
		const routeBaseURLs = new Map(pendingRoutes.map((routeKey) => [routeKey, routeDefaultBaseURL(routeKey, configurableProviders)]));
		const imported = {};
		for (const routeKey of pendingRoutes) {
			const profile = profiles[routeKey];
			const resolved = [];
			try {
				resolved.push(...await this.ctx.llm.listModels(routeKey));
			} catch {}
			imported[routeKey] = {
				profile,
				resolvedModelIds: new Set(resolved.map((model) => model.id)),
				models: new Map(resolved.map((model) => [model.id, model]))
			};
		}
		await this.store.transact((draft) => {
			const now = (/* @__PURE__ */ new Date()).toISOString();
			for (const [routeKey, importedRoute] of Object.entries(imported)) {
				const profile = importedRoute.profile;
				const providerId = providerIdForImportedRoute(routeKey);
				const profileById = profileModels(profile);
				const ids = new Set(importedRoute.resolvedModelIds);
				if (ids.size === 0) for (const id of profileById.keys()) ids.add(id);
				const keyRef = profile.apiKeyEnv ?? defaultApiKeyRef(routeKey);
				if (providerId !== void 0) {
					const previous = draft.providers[providerId] ?? {};
					const overrides = { ...previous.modelOverrides ?? {} };
					for (const model of catalogModels()) {
						if (model.providerId !== providerId || model.type !== "chat") continue;
						overrides[model.id] = {
							...overrides[model.id] ?? {},
							enabled: ids.has(model.id)
						};
					}
					const customModels = { ...previous.customModels ?? {} };
					for (const id of ids) {
						if (catalogModels().some((model) => model.providerId === providerId && model.id === id)) continue;
						customModels[id] = modelCardFromInfo(providerId, importedRoute.models.get(id) ?? {
							provider: routeKey,
							id,
							name: id
						}, profileById.get(id));
					}
					draft.providers[providerId] = {
						...previous,
						enabled: true,
						routeKey,
						apiKeyRef: keyRef,
						imported: true,
						config: profileConfig(profile, previous.config, defaultBaseURL(providerId) === void 0 ? routeBaseURLs.get(routeKey) : void 0),
						modelOverrides: overrides,
						...Object.keys(customModels).length === 0 ? {} : { customModels },
						updatedAt: now
					};
					draft.importedProfiles[routeKey] = {
						routeKey,
						providerId,
						importedAt: now
					};
				} else {
					const slug = routeKey.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "") || "provider";
					let id = `imported-${slug}`;
					let suffix = 2;
					while (draft.providers[id] !== void 0) id = `imported-${slug}-${suffix++}`;
					const models = {};
					for (const model of importedRoute.models.values()) models[model.id] = modelCardFromInfo(id, model, profileById.get(model.id));
					for (const idOfProfile of profileById.keys()) if (models[idOfProfile] === void 0) models[idOfProfile] = modelCardFromInfo(id, {
						provider: routeKey,
						id: idOfProfile,
						name: profileById.get(idOfProfile)?.name ?? idOfProfile
					}, profileById.get(idOfProfile));
					draft.providers[id] = {
						enabled: true,
						routeKey,
						apiKeyRef: keyRef,
						imported: true,
						config: profileConfig(profile, void 0, routeBaseURLs.get(routeKey)),
						customModels: models,
						customProvider: {
							name: profile.displayName ?? routeKey,
							sdkType: profile.api === "anthropic-messages" ? "anthropic" : profile.api === "google-generative-ai" ? "google" : "openai",
							importedFromDsh: true
						},
						updatedAt: now
					};
					draft.importedProfiles[routeKey] = {
						routeKey,
						providerId: id,
						importedAt: now
					};
				}
			}
		});
	}
	async bootstrap() {
		await this.start();
		return this.clientState();
	}
	async clientState() {
		await this.start();
		const state = this.store.current;
		const credentials = {};
		const providerIds = /* @__PURE__ */ new Set([...catalogProviderIds(), ...Object.keys(state.providers)]);
		for (const providerId of providerIds) {
			const ref = this.credentialRefOf(providerId);
			credentials[providerId] = await this.credentialStatus(ref);
		}
		const visible = structuredClone(state);
		for (const provider of Object.values(visible.providers)) if (provider.config?.headers !== void 0) provider.config.headers = publicProviderHeaders(provider.config.headers);
		return {
			state: visible,
			credentials
		};
	}
	async credentialStatus(ref) {
		try {
			const info = await this.ctx.credentials.describe(asCredentialRef(ref));
			return {
				configured: info.configured,
				writable: info.writable,
				...info.source === void 0 ? {} : { source: info.source },
				...info.masked === void 0 ? {} : { masked: info.masked }
			};
		} catch {
			return {
				configured: false,
				writable: false
			};
		}
	}
	routeKeyOf(providerId) {
		return providerRouteKey(providerId, this.store.current.providers[providerId]);
	}
	credentialRefOf(providerId) {
		if (isOfficialDeepSeek(providerId)) return OFFICIAL_DEEPSEEK_API_KEY_REF;
		return this.store.current.providers[providerId]?.apiKeyRef ?? defaultApiKeyRef(this.routeKeyOf(providerId));
	}
	providerDefinition(providerId) {
		const catalog = providerOf(providerId);
		if (catalog !== void 0) return catalog;
		const custom = this.store.current.providers[providerId]?.customProvider;
		if (custom === void 0) return void 0;
		return {
			id: providerId,
			name: custom.name,
			description: custom.description ?? "",
			enabled: true,
			settings: {
				sdkType: custom.sdkType,
				supportResponsesApi: custom.sdkType === "openai" || custom.sdkType === "router",
				showModelFetcher: true,
				proxyUrl: {}
			}
		};
	}
	providerNeedsApiKey(providerId) {
		if (isOAuthProviderId(providerId)) return false;
		const custom = this.store.current.providers[providerId]?.customProvider;
		return custom === void 0 ? providerRequiresApiKey(providerId) : custom.sdkType !== "ollama";
	}
	async hasOAuthCredential(providerId) {
		const routeKey = providerRouteKey(providerId, this.store.current.providers[providerId]);
		try {
			const record = await this.ctx.credentials.describeRecord(oauthCredentialKey(routeKey));
			return record.configured && record.kind === "grant";
		} catch {
			return false;
		}
	}
	async setProviderEnabled(providerId, enabled) {
		await this.start();
		if (!enabled) this.requireEditableHeaders(providerId);
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			draft.providers[providerId] = {
				...previous,
				enabled,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	requireEditableHeaders(providerId) {
		const profile = readPiAiProfiles(this.ctx).profiles[this.routeKeyOf(providerId)];
		if (hasProtectedHeaders(profile?.headers)) throw new ProviderHeaderError("此服务商包含受保护的请求头，请先在 DSH 模型配置中处理");
	}
	async updateProviderConfig(providerId, patch) {
		await this.start();
		const provider = this.providerDefinition(providerId);
		if (provider === void 0) throw new Error("未知服务商");
		const old = this.store.current.providers[providerId];
		const headers = patch.headers == null ? {} : normalizeProviderHeaders(patch.headers);
		if (Object.hasOwn(patch, "headers")) {
			if (!supportsProviderHeaders(provider)) throw new ProviderHeaderError("此服务商不支持自定义请求头");
			this.requireEditableHeaders(providerId);
		}
		const previousURL = old?.config?.baseURL || this.defaultBaseURLFor(providerId);
		const nextURL = Object.hasOwn(patch, "baseURL") ? patch.baseURL || this.defaultBaseURLFor(providerId) : previousURL;
		if (nextURL !== previousURL) {
			this.requireEditableHeaders(providerId);
			if (nextURL) {
				const url = typeof nextURL === "string" ? URL.parse(nextURL) : null;
				if (!url || !["https:", "http:"].includes(url.protocol) || url.username || url.password) throw new ProviderHeaderError("请使用不含凭据的 HTTP(S) 接口地址");
			}
		}
		const changedOrigin = previousURL !== nextURL && (!previousURL || !nextURL || new URL(previousURL).origin !== new URL(nextURL).origin);
		if (changedOrigin) {
			if (Object.keys(headers).length > 0) throw new ProviderHeaderError("请先保存新地址再设置请求头");
			if (previousURL && this.providerNeedsApiKey(providerId) && (await this.ctx.credentials.describe(asCredentialRef(this.credentialRefOf(providerId)))).configured) throw new ProviderHeaderError("更换接口来源前请先移除旧 API Key");
		}
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			if (!isDeepStrictEqual(old, draft.providers[providerId])) throw new Error("服务商配置已变更，请刷新后重试");
			const config = { ...previous.config ?? {} };
			for (const [key, value] of Object.entries(patch)) {
				if (key === "headers" || key === "__proto__" || key === "prototype" || key === "constructor") continue;
				if (value === null || value === void 0) delete config[key];
				else config[key] = value;
			}
			if (changedOrigin || Object.hasOwn(patch, "headers")) {
				if (Object.keys(headers).length > 0) config.headers = headers;
				else delete config.headers;
			}
			draft.providers[providerId] = {
				...previous,
				config,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async setProviderApiKey(providerId, value) {
		await this.start();
		if (!value?.trim()) this.requireEditableHeaders(providerId);
		const ref = this.credentialRefOf(providerId);
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			draft.providers[providerId] = {
				...previous,
				apiKeyRef: ref,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		if (value === null || value.trim() === "") await this.ctx.credentials.unset(asCredentialRef(ref));
		else {
			const trimmed = value.trim();
			if (!trimmed) throw new Error("API Key 不能为空");
			await this.ctx.credentials.set(asCredentialRef(ref), trimmed);
		}
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async hasConfiguredCredential(providerId) {
		const ref = this.credentialRefOf(providerId);
		try {
			return (await this.ctx.credentials.describe(asCredentialRef(ref))).configured;
		} catch {
			return false;
		}
	}
	async reconcileOfficialProfiles() {
		if (this.disposed) return;
		await this.importOfficialProfiles();
		const profiles = readPiAiProfiles(this.ctx).profiles;
		const owners = this.routeOwners(this.store.current);
		const configurableProviders = this.ctx.llm.listConfigurableProviders();
		const entries = [];
		for (const [route, profile] of Object.entries(profiles)) {
			const providerId = owners.get(route);
			if (providerId === void 0) continue;
			const profileModelMap = profileModels(profile);
			let resolved = [];
			let modelsKnown = profile.models !== void 0;
			let enabledIds = new Set(profileModelMap.keys());
			if (!modelsKnown) try {
				resolved = [...await this.ctx.llm.listModels(route)];
				enabledIds = new Set(resolved.map((model) => model.id));
				modelsKnown = true;
			} catch {
				enabledIds = /* @__PURE__ */ new Set();
			}
			entries.push({
				providerId,
				route,
				profile,
				profileModelMap,
				enabledIds,
				resolved,
				modelsKnown,
				fallbackBaseURL: providerOf(providerId) !== void 0 && defaultBaseURL(providerId) !== void 0 ? void 0 : routeDefaultBaseURL(route, configurableProviders)
			});
		}
		const before = new Set(this.knownProfileRoutes);
		const after = new Set(Object.keys(profiles));
		const now = (/* @__PURE__ */ new Date()).toISOString();
		await this.store.transact((draft) => {
			for (const entry of entries) {
				const previous = draft.providers[entry.providerId] ?? {};
				const provider = providerOf(entry.providerId);
				const overrides = { ...previous.modelOverrides ?? {} };
				const customModels = { ...previous.customModels ?? {} };
				if (entry.modelsKnown) {
					if (provider !== void 0) for (const model of catalogModels()) {
						if (model.providerId !== entry.providerId || model.type !== "chat") continue;
						overrides[model.id] = {
							...overrides[model.id] ?? {},
							enabled: entry.enabledIds.has(model.id)
						};
					}
					for (const [id, model] of Object.entries(customModels)) if (model.type === "chat") overrides[id] = {
						...overrides[id] ?? {},
						enabled: entry.enabledIds.has(id)
					};
				}
				for (const [id, profileModel] of entry.profileModelMap) {
					const baseCatalogModel = catalogModels().find((model) => model.providerId === entry.providerId && model.id === id);
					const resolvedModel = entry.resolved.find((model) => model.id === id);
					if (baseCatalogModel !== void 0) {
						if (baseCatalogModel.type !== "chat") continue;
						const target = applyProfileModel(baseCatalogModel, profileModel);
						if (!isDeepStrictEqual(target, baseCatalogModel)) customModels[id] = {
							...customModels[id] ?? {},
							...target,
							providerId: entry.providerId,
							source: customModels[id]?.source ?? "builtin"
						};
						else if (customModels[id]?.source === "builtin") delete customModels[id];
					} else {
						const target = applyProfileModel(customModels[id] ?? modelCardFromInfo(entry.providerId, resolvedModel ?? {
							provider: entry.route,
							id,
							name: profileModel.name ?? id
						}, profileModel), profileModel);
						customModels[id] = {
							...target,
							id,
							providerId: entry.providerId,
							type: "chat",
							source: typeof target.source === "string" ? target.source : "imported"
						};
					}
				}
				for (const resolvedModel of entry.resolved) {
					if (catalogModels().some((model) => model.providerId === entry.providerId && model.id === resolvedModel.id)) continue;
					if (customModels[resolvedModel.id] !== void 0) continue;
					customModels[resolvedModel.id] = {
						...modelCardFromInfo(entry.providerId, resolvedModel, entry.profileModelMap.get(resolvedModel.id)),
						source: "imported"
					};
				}
				const config = profileConfig(entry.profile, previous.config, entry.fallbackBaseURL);
				if (provider !== void 0 && protocolForProvider(provider) === "openai-completions") config.enableResponseApi = entry.profile.api === "openai-responses";
				const apiKeyRef = entry.profile.apiKeyEnv ?? previous.apiKeyRef ?? defaultApiKeyRef(entry.route);
				const next = {
					...previous,
					enabled: true,
					routeKey: entry.route,
					apiKeyRef,
					config,
					modelOverrides: overrides,
					customModels
				};
				if (!isDeepStrictEqual(comparableProvider(previous), comparableProvider(next))) {
					next.updatedAt = now;
					draft.providers[entry.providerId] = next;
				}
			}
			for (const route of before) {
				if (after.has(route)) continue;
				const providerId = owners.get(route);
				const previous = providerId === void 0 ? void 0 : draft.providers[providerId];
				if (providerId !== void 0 && previous !== void 0 && previous.enabled === true) draft.providers[providerId] = {
					...previous,
					enabled: false,
					updatedAt: now
				};
			}
		});
		this.knownProfileRoutes = after;
		await this.syncSpeechProviders();
	}
	async syncChatProfile(providerId) {
		await this.syncSpeechProviders();
		if (isOfficialDeepSeek(providerId)) return;
		const providerState = this.store.current.providers[providerId];
		const provider = this.providerDefinition(providerId);
		if (provider === void 0) return;
		const routeKey = providerRouteKey(providerId, providerState);
		if (!(providerState?.enabled ?? provider.enabled === true)) {
			await removePiAiProfile(this.ctx, routeKey);
			return;
		}
		if (providerAiProtocol(provider, providerState) === void 0) return;
		if (!(isOAuthProviderId(providerId) ? await this.hasOAuthCredential(providerId) : !this.providerNeedsApiKey(providerId) || await this.hasConfiguredCredential(providerId))) {
			if (providerState?.imported !== true) await removePiAiProfile(this.ctx, routeKey);
			return;
		}
		const profile = buildChatProfile(provider, providerState, routeDefaultBaseURL(routeKey, this.ctx.llm.listConfigurableProviders()));
		if (profile === void 0) return;
		const current = readPiAiProfiles(this.ctx).profiles[routeKey];
		const merged = mergeProfiles(current, profile);
		if (current !== void 0 && isDeepStrictEqual(current, merged)) return;
		await writePiAiProfile(this.ctx, routeKey, merged);
	}
	async setModelEnabled(providerId, modelId, enabled) {
		await this.start();
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			if (!providerModels(providerId, previous).some((model) => model.id === modelId)) throw new Error(`未知模型：${providerId}/${modelId}`);
			draft.providers[providerId] = {
				...previous,
				modelOverrides: {
					...previous.modelOverrides ?? {},
					[modelId]: {
						...previous.modelOverrides?.[modelId] ?? {},
						enabled
					}
				},
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async saveModel(providerId, modelId, patch, create) {
		await this.start();
		if (!providerOf(providerId) && this.store.current.providers[providerId]?.customProvider === void 0) throw new Error(`未知服务商：${providerId}`);
		if (!/^[\w.:/@+-]+$/u.test(modelId)) throw new Error("模型 ID 含有不支持的字符");
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			const models = providerModels(providerId, previous);
			const existingCatalog = catalogModels().some((model) => model.providerId === providerId && model.id === modelId);
			const existing = models.find((model) => model.id === modelId);
			if (create && existing !== void 0) throw new Error(`模型已存在：${modelId}`);
			if (!create && existing === void 0) throw new Error(`未知模型：${providerId}/${modelId}`);
			const customModels = { ...previous.customModels ?? {} };
			if (create) {
				const type = typeof patch.type === "string" ? patch.type : "chat";
				customModels[modelId] = {
					...patch,
					id: modelId,
					providerId,
					displayName: patch.displayName || modelId,
					type,
					source: typeof patch.source === "string" ? patch.source : "custom",
					enabled: patch.enabled ?? true
				};
			} else if (existingCatalog && previous.customModels?.[modelId] === void 0) customModels[modelId] = {
				...existing,
				...patch,
				id: modelId,
				providerId
			};
			else customModels[modelId] = {
				...existing,
				...patch,
				id: modelId,
				providerId
			};
			const overrides = { ...previous.modelOverrides ?? {} };
			if (patch.enabled !== void 0) overrides[modelId] = {
				...overrides[modelId] ?? {},
				enabled: patch.enabled
			};
			draft.providers[providerId] = {
				...previous,
				...Object.keys(customModels).length === 0 ? {} : { customModels },
				...Object.keys(overrides).length === 0 ? {} : { modelOverrides: overrides },
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async deleteModel(providerId, modelId) {
		await this.start();
		if (catalogModels().some((model) => model.providerId === providerId && model.id === modelId)) throw new Error("内置模型不能删除，只能停用");
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			const customModels = { ...previous.customModels ?? {} };
			if (customModels[modelId] === void 0) throw new Error(`未知的自定义模型：${providerId}/${modelId}`);
			delete customModels[modelId];
			const modelOverrides = { ...previous.modelOverrides ?? {} };
			delete modelOverrides[modelId];
			draft.providers[providerId] = {
				...previous,
				...Object.keys(customModels).length === 0 ? { customModels: void 0 } : { customModels },
				modelOverrides,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async resolvedApiKey(providerId) {
		try {
			return (await this.ctx.credentials.resolve(asCredentialRef(this.credentialRefOf(providerId))))?.value;
		} catch {
			return;
		}
	}
	defaultBaseURLFor(providerId) {
		return resolveDefaultBaseURL(providerId, this.routeKeyOf(providerId), this.ctx.llm.listConfigurableProviders());
	}
	async discoveryFor(providerId) {
		const provider = this.providerDefinition(providerId);
		if (provider === void 0) throw new Error("未知服务商");
		if (providerOf(providerId) !== void 0 && !providerSupportsChat(providerId)) throw new Error("该服务商不支持对话模型");
		const providerState = this.store.current.providers[providerId];
		const api = providerAiProtocol(provider, providerState);
		if (api === void 0) throw new Error("该服务商的接口协议尚不支持 DSH 模型发现");
		const configured = typeof providerState?.config?.baseURL === "string" ? providerState.config.baseURL : void 0;
		const baseURL = configured !== void 0 && configured.length > 0 ? configured : this.defaultBaseURLFor(providerId);
		if (baseURL === void 0) throw new Error("请先填写 API 代理地址");
		const apiKey = this.providerNeedsApiKey(providerId) ? await this.resolvedApiKey(providerId) : void 0;
		if (this.providerNeedsApiKey(providerId) && (apiKey === void 0 || apiKey.length === 0)) throw new Error("请先配置 API Key");
		if (!isDeepStrictEqual(providerState, this.store.current.providers[providerId])) throw new Error("服务商配置已变更，请重试");
		const headers = publicProviderHeaders(providerState?.config?.headers);
		if (supportsProviderHeaders(provider) && Object.keys(headers).length > 0) {
			const route = this.routeKeyOf(providerId);
			const profile = readPiAiProfiles(this.ctx).profiles[route];
			if (profile?.baseURL !== baseURL || profile.api !== api || !isDeepStrictEqual(profile.headers, headers)) throw new ProviderHeaderError("自定义请求头需要匹配的 DSH 模型配置，请先启用服务商并配置对话模型");
			return {
				provider: route,
				baseURL,
				api,
				...apiKey === void 0 ? {} : { apiKey }
			};
		}
		return {
			baseURL,
			api,
			...apiKey === void 0 ? {} : { apiKey }
		};
	}
	async updateCustomProvider(providerId, patch) {
		await this.start();
		const previous = this.store.current.providers[providerId];
		if (previous?.customProvider === void 0) throw new Error("只能编辑自定义服务商");
		if (patch.sdkType !== void 0 && ![
			"openai",
			"anthropic",
			"google",
			"ollama",
			"router"
		].includes(patch.sdkType)) throw new Error("不支持的接口协议");
		if (patch.logo !== void 0 && patch.logo !== null && patch.logo.trim().length > 0) try {
			const parsed = new URL(patch.logo.trim());
			if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("logo");
		} catch {
			throw new Error("服务商 Logo 必须是合法的 http(s) URL");
		}
		const nextCustom = {
			...previous.customProvider,
			...patch.name === void 0 ? {} : { name: patch.name.trim() || previous.customProvider.name },
			...patch.description === void 0 ? {} : { description: patch.description === null ? void 0 : patch.description.trim() || void 0 },
			...patch.logo === void 0 ? {} : { logo: patch.logo === null ? void 0 : patch.logo.trim() || void 0 },
			...patch.sdkType === void 0 ? {} : { sdkType: patch.sdkType }
		};
		await this.store.transact((draft) => {
			const current = draft.providers[providerId];
			if (current === void 0) return;
			draft.providers[providerId] = {
				...current,
				customProvider: nextCustom,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async deleteCustomProvider(providerId) {
		await this.start();
		const previous = this.store.current.providers[providerId];
		if (previous?.customProvider === void 0) throw new Error("只能删除自定义服务商");
		const routeKey = providerRouteKey(providerId, previous);
		await removePiAiProfile(this.ctx, routeKey);
		if (previous.apiKeyRef !== void 0) try {
			await this.ctx.credentials.unset(asCredentialRef(previous.apiKeyRef));
		} catch {}
		await this.store.transact((draft) => {
			delete draft.providers[providerId];
			for (const [key, imported] of Object.entries(draft.importedProfiles)) if (imported.routeKey === routeKey || imported.providerId === providerId) delete draft.importedProfiles[key];
		});
		return this.clientState();
	}
	async clearRemoteModels(providerId) {
		await this.start();
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			const customModels = { ...previous.customModels ?? {} };
			const modelOverrides = { ...previous.modelOverrides ?? {} };
			for (const [id, model] of Object.entries(customModels)) {
				if (model.source !== "remote") continue;
				delete customModels[id];
				delete modelOverrides[id];
			}
			draft.providers[providerId] = {
				...previous,
				customModels: Object.keys(customModels).length === 0 ? void 0 : customModels,
				modelOverrides,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async resetModels(providerId) {
		await this.start();
		await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			draft.providers[providerId] = {
				...previous,
				customModels: void 0,
				modelOverrides: void 0,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		await this.syncChatProfile(providerId);
		return this.clientState();
	}
	async createCustomProvider(input) {
		await this.start();
		const id = input.id.trim().toLowerCase();
		if (!/^[\d_a-z-]+$/u.test(id)) throw new Error("服务商 ID 只能包含小写字母、数字、下划线和连字符");
		if (providerOf(id) !== void 0 || this.store.current.providers[id] !== void 0) throw new Error("服务商 ID 已存在");
		if (![
			"openai",
			"anthropic",
			"google",
			"ollama",
			"router"
		].includes(input.sdkType)) throw new Error("不支持的接口协议");
		const baseURL = input.baseURL.trim();
		let parsed;
		try {
			parsed = new URL(baseURL);
		} catch {
			throw new Error("API 代理地址必须是合法 URL");
		}
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("API 代理地址必须使用 http(s)");
		if (input.logo !== void 0 && input.logo.trim().length > 0) try {
			const logo = new URL(input.logo.trim());
			if (logo.protocol !== "http:" && logo.protocol !== "https:") throw new Error("logo");
		} catch {
			throw new Error("服务商 Logo 必须是合法的 http(s) URL");
		}
		const routeKey = `lobe-custom-${id}`;
		const apiKeyRef = defaultApiKeyRef(routeKey);
		await this.store.transact((draft) => {
			draft.providers[id] = {
				enabled: true,
				routeKey,
				apiKeyRef,
				config: { baseURL },
				customProvider: {
					name: input.name?.trim() || id,
					...input.description?.trim() ? { description: input.description.trim() } : {},
					...input.logo?.trim() ? { logo: input.logo.trim() } : {},
					sdkType: input.sdkType
				},
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
		});
		if (input.apiKey !== void 0 && input.apiKey.trim().length > 0) await this.ctx.credentials.set(asCredentialRef(apiKeyRef), input.apiKey.trim());
		await this.syncChatProfile(id);
		return this.clientState();
	}
	async checkProvider(providerId) {
		await this.start();
		try {
			const request = await this.discoveryFor(providerId);
			await this.ctx.llm.discoverModels("llm-pi-ai", request);
			return { ok: true };
		} catch (error) {
			return {
				ok: false,
				error: error instanceof Error ? error.message : String(error)
			};
		}
	}
	async fetchProviderModels(providerId) {
		await this.start();
		const request = await this.discoveryFor(providerId);
		const discovered = await this.ctx.llm.discoverModels("llm-pi-ai", request);
		const result = await this.store.transact((draft) => {
			const previous = draft.providers[providerId] ?? {};
			const customModels = { ...previous.customModels ?? {} };
			const catalogKeys = new Set(catalogModels().filter((model) => model.providerId === providerId).map((model) => model.id));
			let added = 0;
			for (const remote of discovered) {
				if (catalogKeys.has(remote.id)) continue;
				const existing = customModels[remote.id];
				if (existing !== void 0 && existing.source !== "remote") continue;
				if (existing === void 0) added++;
				const abilities = {};
				if (remote.inputModalities?.includes("image")) abilities.vision = true;
				customModels[remote.id] = {
					...existing ?? {},
					id: remote.id,
					providerId,
					displayName: existing?.displayName ?? remote.name ?? remote.id,
					type: "chat",
					source: "remote",
					enabled: existing?.enabled ?? false,
					...remote.contextWindow === void 0 ? {} : { contextWindowTokens: remote.contextWindow },
					...remote.maxTokens === void 0 ? {} : { maxOutput: remote.maxTokens },
					...Object.keys(abilities).length === 0 ? {} : { abilities }
				};
			}
			draft.providers[providerId] = {
				...previous,
				customModels,
				updatedAt: (/* @__PURE__ */ new Date()).toISOString()
			};
			return added;
		});
		await this.syncChatProfile(providerId);
		return {
			...await this.clientState(),
			added: result,
			total: discovered.length
		};
	}
	oauthView(providerId, state, signedIn, available) {
		return {
			providerId,
			state: state?.state ?? "idle",
			signedIn,
			available,
			...state?.message === void 0 ? {} : { message: state.message },
			...state?.url === void 0 ? {} : { url: state.url },
			...state?.code === void 0 ? {} : { code: state.code },
			...state?.prompt === void 0 ? {} : { prompt: state.prompt },
			...state?.error === void 0 ? {} : { error: state.error }
		};
	}
	async oauthStatusOf(providerId) {
		if (!isOAuthProviderId(providerId)) throw new Error("该服务商不使用 OAuth 登录");
		const routeKey = providerRouteKey(providerId, this.store.current.providers[providerId]);
		const attempt = oauthAttempts.get(providerId);
		const signedIn = await this.hasOAuthCredential(providerId);
		const available = this.ctx.get("authorization")?.describe(oauthCredentialKey(routeKey)) !== void 0;
		return this.oauthView(providerId, attempt, signedIn, available);
	}
	async oauthStatus(providerId) {
		await this.start();
		return this.oauthStatusOf(providerId);
	}
	async oauthStart(providerId) {
		await this.start();
		if (!isOAuthProviderId(providerId)) throw new Error("该服务商不使用 OAuth 登录");
		const authorization = this.ctx.get("authorization");
		if (authorization === void 0) throw new Error("当前 DSH 实例没有可用的授权登录服务");
		const routeKey = providerRouteKey(providerId, this.store.current.providers[providerId]);
		const key = oauthCredentialKey(routeKey);
		if (authorization.describe(key) === void 0) throw new Error("当前 pi-ai 版本没有注册这个服务商的登录流程");
		const previous = oauthAttempts.get(providerId);
		if (previous !== void 0 && (previous.state === "running" || previous.state === "prompt")) return this.oauthStatusOf(providerId);
		const attempt = {
			providerId,
			routeKey,
			controller: new AbortController(),
			state: "running"
		};
		oauthAttempts.set(providerId, attempt);
		authorization.begin({
			key,
			method: "oauth",
			interaction: {
				notify: (notice) => {
					attempt.message = notice.message;
					if (notice.url !== void 0) attempt.url = notice.url;
					if (notice.code !== void 0) attempt.code = notice.code;
				},
				prompt: (prompt) => new Promise((resolve, reject) => {
					if (prompt.kind === "select" && prompt.options.some((option) => option.id === "device_code")) {
						resolve("device_code");
						return;
					}
					attempt.state = "prompt";
					if (prompt.kind === "select") attempt.prompt = {
						kind: "select",
						message: prompt.message,
						...prompt.options === void 0 ? {} : { options: prompt.options.map((option) => ({
							id: option.id,
							label: option.label,
							...option.description === void 0 ? {} : { description: option.description }
						})) }
					};
					else attempt.prompt = {
						kind: prompt.kind,
						message: prompt.message,
						...prompt.placeholder === void 0 ? {} : { placeholder: prompt.placeholder }
					};
					attempt.resolvePrompt = (value) => {
						attempt.prompt = void 0;
						attempt.resolvePrompt = void 0;
						attempt.rejectPrompt = void 0;
						attempt.state = "running";
						resolve(value);
					};
					attempt.rejectPrompt = (error) => {
						attempt.prompt = void 0;
						attempt.resolvePrompt = void 0;
						attempt.rejectPrompt = void 0;
						reject(error);
					};
					prompt.signal?.addEventListener("abort", () => {
						attempt.rejectPrompt?.(/* @__PURE__ */ new Error("登录提示已取消"));
					}, { once: true });
				})
			},
			signal: attempt.controller.signal
		}).then(() => {
			attempt.state = "authorized";
			attempt.message = "登录成功";
			attempt.prompt = void 0;
			this.syncChatProfile(providerId).catch((error) => {
				this.ctx.logger?.warn?.(`[dsh-unified-provider] 授权后同步模型配置失败：${error instanceof Error ? error.message : String(error)}`);
			});
		}, (error) => {
			if (error instanceof Error && error.name === "AuthorizationError" && error.message.includes("cancelled")) attempt.state = "cancelled";
			else if (attempt.controller.signal.aborted) attempt.state = "cancelled";
			else {
				attempt.state = "failed";
				attempt.error = error instanceof Error ? error.message : String(error);
			}
			attempt.prompt = void 0;
		});
		return this.oauthStatusOf(providerId);
	}
	async oauthAnswer(providerId, value) {
		await this.start();
		const attempt = oauthAttempts.get(providerId);
		if (attempt?.resolvePrompt === void 0) throw new Error("当前没有等待输入的登录步骤");
		attempt.resolvePrompt(value);
		return this.oauthStatusOf(providerId);
	}
	async oauthCancel(providerId) {
		await this.start();
		const attempt = oauthAttempts.get(providerId);
		if (attempt !== void 0 && (attempt.state === "running" || attempt.state === "prompt")) {
			attempt.rejectPrompt?.(/* @__PURE__ */ new Error("已取消登录"));
			attempt.controller.abort(/* @__PURE__ */ new Error("已取消登录"));
			attempt.state = "cancelled";
			attempt.prompt = void 0;
		}
		return this.oauthStatusOf(providerId);
	}
	async oauthSignOut(providerId) {
		await this.start();
		if (!isOAuthProviderId(providerId)) throw new Error("该服务商不使用 OAuth 登录");
		const key = oauthCredentialKey(providerRouteKey(providerId, this.store.current.providers[providerId]));
		const attempt = oauthAttempts.get(providerId);
		if (attempt !== void 0 && (attempt.state === "running" || attempt.state === "prompt")) {
			attempt.rejectPrompt?.(/* @__PURE__ */ new Error("已断开登录"));
			attempt.controller.abort(/* @__PURE__ */ new Error("已断开登录"));
		}
		oauthAttempts.delete(providerId);
		await this.ctx.credentials.deleteRecord(key);
		await this.syncChatProfile(providerId);
		return this.oauthStatusOf(providerId);
	}
	async updateOfficialProfile(routeKey, profile) {
		if (profile === null) await removePiAiProfile(this.ctx, routeKey);
		else await writePiAiProfile(this.ctx, routeKey, profile);
	}
	catalogData() {
		return {
			providers: [...catalogProviderIds()].map((id) => providerOf(id)).filter((provider) => provider !== void 0),
			models: [...catalogModels()]
		};
	}
};
let runtime;
async function activeRuntime() {
	if (runtime === void 0) runtime = new ProviderRuntime(getServerContext(server), resolveUnifiedProviderStatePath());
	await runtime.start();
	return runtime;
}
const providers = defineService({
	async start() {
		const current = await activeRuntime();
		return async () => {
			if (runtime === current) runtime = void 0;
			await current.dispose();
		};
	},
	async clientState() {
		return (await activeRuntime()).clientState();
	},
	async setProviderEnabled(providerId, enabled) {
		return (await activeRuntime()).setProviderEnabled(providerId, enabled);
	},
	async updateProviderConfig(providerId, patch) {
		return (await activeRuntime()).updateProviderConfig(providerId, patch);
	},
	async setProviderApiKey(providerId, value) {
		return (await activeRuntime()).setProviderApiKey(providerId, value);
	},
	async setModelEnabled(providerId, modelId, enabled) {
		return (await activeRuntime()).setModelEnabled(providerId, modelId, enabled);
	},
	async saveModel(providerId, modelId, patch, create) {
		return (await activeRuntime()).saveModel(providerId, modelId, patch, create);
	},
	async deleteModel(providerId, modelId) {
		return (await activeRuntime()).deleteModel(providerId, modelId);
	},
	async oauthStatus(providerId) {
		return (await activeRuntime()).oauthStatus(providerId);
	},
	async oauthStart(providerId) {
		return (await activeRuntime()).oauthStart(providerId);
	},
	async oauthAnswer(providerId, value) {
		return (await activeRuntime()).oauthAnswer(providerId, value);
	},
	async oauthCancel(providerId) {
		return (await activeRuntime()).oauthCancel(providerId);
	},
	async oauthSignOut(providerId) {
		return (await activeRuntime()).oauthSignOut(providerId);
	},
	async createCustomProvider(input) {
		return (await activeRuntime()).createCustomProvider(input);
	},
	async clearRemoteModels(providerId) {
		return (await activeRuntime()).clearRemoteModels(providerId);
	},
	async updateCustomProvider(providerId, patch) {
		return (await activeRuntime()).updateCustomProvider(providerId, patch);
	},
	async deleteCustomProvider(providerId) {
		return (await activeRuntime()).deleteCustomProvider(providerId);
	},
	async resetModels(providerId) {
		return (await activeRuntime()).resetModels(providerId);
	},
	async checkProvider(providerId) {
		return (await activeRuntime()).checkProvider(providerId);
	},
	async fetchProviderModels(providerId) {
		return (await activeRuntime()).fetchProviderModels(providerId);
	}
});
// src/server/validation.ts
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function requireRecord(value, label) {
	if (!isRecord(value)) throw new HTTPError({
		status: 400,
		message: `请求体 ${label} 无效`
	});
	return value;
}
function requireString(value, label) {
	if (typeof value !== "string" || value.length === 0) throw new HTTPError({
		status: 400,
		message: `${label} 必须是非空字符串`
	});
	return value;
}
function requireBoolean(value, label) {
	if (typeof value !== "boolean") throw new HTTPError({
		status: 400,
		message: `${label} 必须是布尔值`
	});
	return value;
}
// src/server/routes/model.clear-remote.ts
const clearRemoteModels = defineEventHandler(async (event) => {
	const providerId = requireString(requireRecord(await readBody(event), "body").providerId, "providerId");
	return providers.clearRemoteModels(providerId);
});
// src/server/routes/model.delete.ts
const deleteModel = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	const modelId = requireString(body.modelId, "modelId");
	return providers.deleteModel(providerId, modelId);
});
// src/server/routes/model.enabled.ts
const setModelEnabled = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	const modelId = requireString(body.modelId, "modelId");
	const enabled = requireBoolean(body.enabled, "enabled");
	return providers.setModelEnabled(providerId, modelId, enabled);
});
// src/server/routes/model.fetch.ts
const fetchModels = defineEventHandler(async (event) => {
	const providerId = requireString(requireRecord(await readBody(event), "body").providerId, "providerId");
	try {
		return await providers.fetchProviderModels(providerId);
	} catch (error) {
		throw new HTTPError({
			status: 400,
			message: error instanceof Error ? error.message : String(error)
		});
	}
});
// src/server/routes/model.reset.ts
const resetModels = defineEventHandler(async (event) => {
	const providerId = requireString(requireRecord(await readBody(event), "body").providerId, "providerId");
	return providers.resetModels(providerId);
});
// src/server/routes/model.save.ts
const saveModel = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	const modelId = requireString(body.modelId, "modelId");
	const create = requireBoolean(body.create, "create");
	const patch = requireRecord(body.patch, "patch");
	return providers.saveModel(providerId, modelId, patch, create);
});
// src/server/routes/provider.api-key.ts
const setProviderApiKey = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	if (body.value !== null && typeof body.value !== "string") throw new HTTPError({
		status: 400,
		message: "value 必须是字符串或 null"
	});
	return providers.setProviderApiKey(providerId, body.value);
});
// src/server/routes/provider.check.ts
const checkProvider = defineEventHandler(async (event) => {
	const providerId = requireString(requireRecord(await readBody(event), "body").providerId, "providerId");
	return providers.checkProvider(providerId);
});
// src/server/routes/provider.config.ts
const updateProviderConfig = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	const patch = requireRecord(body.patch, "patch");
	return providers.updateProviderConfig(providerId, patch);
});
// src/server/routes/provider.create.ts
const createCustomProvider = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const input = {
		id: requireString(body.id, "id"),
		sdkType: requireString(body.sdkType, "sdkType"),
		baseURL: requireString(body.baseURL, "baseURL"),
		...typeof body.name === "string" && body.name.trim().length > 0 ? { name: body.name } : {},
		...typeof body.description === "string" && body.description.trim().length > 0 ? { description: body.description } : {},
		...typeof body.logo === "string" && body.logo.trim().length > 0 ? { logo: body.logo } : {},
		...typeof body.apiKey === "string" && body.apiKey.trim().length > 0 ? { apiKey: body.apiKey } : {}
	};
	try {
		return await providers.createCustomProvider(input);
	} catch (error) {
		throw new HTTPError({
			status: 400,
			message: error instanceof Error ? error.message : String(error)
		});
	}
});
// src/server/routes/provider.delete.ts
const deleteCustomProvider = defineEventHandler(async (event) => {
	const providerId = requireString(requireRecord(await readBody(event), "body").providerId, "providerId");
	try {
		return await providers.deleteCustomProvider(providerId);
	} catch (error) {
		throw new HTTPError({
			status: 400,
			message: error instanceof Error ? error.message : String(error)
		});
	}
});
// src/server/routes/provider.enabled.ts
const setProviderEnabled = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	const enabled = requireBoolean(body.enabled, "enabled");
	return providers.setProviderEnabled(providerId, enabled);
});
// src/server/routes/provider.oauth.ts
const oauthAction = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	const action = requireString(body.action, "action");
	try {
		let result;
		switch (action) {
			case "status":
				result = await providers.oauthStatus(providerId);
				break;
			case "start":
				result = await providers.oauthStart(providerId);
				break;
			case "answer":
				result = await providers.oauthAnswer(providerId, requireString(body.value, "value"));
				break;
			case "cancel":
				result = await providers.oauthCancel(providerId);
				break;
			case "sign-out":
				result = await providers.oauthSignOut(providerId);
				break;
			default: throw new Error("未知的 OAuth 操作");
		}
		return result;
	} catch (error) {
		throw new HTTPError({
			status: 400,
			message: error instanceof Error ? error.message : String(error)
		});
	}
});
// src/server/routes/provider.update.ts
const updateCustomProvider = defineEventHandler(async (event) => {
	const body = requireRecord(await readBody(event), "body");
	const providerId = requireString(body.providerId, "providerId");
	if (body.description !== void 0 && body.description !== null && typeof body.description !== "string") throw new HTTPError({
		status: 400,
		message: "description 必须是字符串或 null"
	});
	if (body.logo !== void 0 && body.logo !== null && typeof body.logo !== "string") throw new HTTPError({
		status: 400,
		message: "logo 必须是字符串或 null"
	});
	const input = {
		...body.name === void 0 ? {} : { name: requireString(body.name, "name") },
		...body.description === void 0 ? {} : { description: body.description },
		...body.logo === void 0 ? {} : { logo: body.logo },
		...body.sdkType === void 0 ? {} : { sdkType: requireString(body.sdkType, "sdkType") }
	};
	try {
		return await providers.updateCustomProvider(providerId, input);
	} catch (error) {
		throw new HTTPError({
			status: 400,
			message: error instanceof Error ? error.message : String(error)
		});
	}
});
// src/server/routes/state.get.ts
const getState = defineEventHandler(async () => providers.clientState());
// src/server/index.ts
function trustRequest(event) {
	return {
		headers: event.req.headers,
		method: event.req.method,
		url: event.req.url,
		...event.req.signal === void 0 ? {} : { signal: event.req.signal }
	};
}
const server = defineWebServer((app) => {
	app.use(async (event, next) => {
		const admission = getServerContext(event).connection.admit(trustRequest(event));
		if ("rejection" in admission) throw new HTTPError({
			status: admission.rejection,
			message: admission.rejection === 401 ? "请先登录 DSH" : "无法验证连接来源"
		});
		try {
			return await next();
		} catch (error) {
			if (error instanceof ProviderHeaderError) throw new HTTPError({
				status: 400,
				message: error.message
			});
			throw error;
		}
	});
	app.get("/api/unified-provider/catalog", getCatalog);
	app.get("/api/unified-provider/state", getState);
	app.post("/api/unified-provider/providers/enabled", setProviderEnabled);
	app.post("/api/unified-provider/providers/config", updateProviderConfig);
	app.post("/api/unified-provider/providers/api-key", setProviderApiKey);
	app.post("/api/unified-provider/models/enabled", setModelEnabled);
	app.post("/api/unified-provider/models/save", saveModel);
	app.post("/api/unified-provider/models/delete", deleteModel);
	app.post("/api/unified-provider/providers/check", checkProvider);
	app.post("/api/unified-provider/models/fetch", fetchModels);
	app.post("/api/unified-provider/models/reset", resetModels);
	app.post("/api/unified-provider/models/clear-remote", clearRemoteModels);
	app.post("/api/unified-provider/providers/create", createCustomProvider);
	app.post("/api/unified-provider/providers/oauth", oauthAction);
	app.post("/api/unified-provider/providers/update", updateCustomProvider);
	app.post("/api/unified-provider/providers/delete", deleteCustomProvider);
});
// src/index.ts
const name = "dsh-unified-provider";
const inject = [
	"webServer",
	"connection",
	"connection:authentication",
	"llm",
	"settings",
	"credentials"
];
async function apply(ctx) {
	await ctx.effect(() => server(ctx), "dsh-unified-provider:routes");
	await ctx.effect(async () => {
		return await providers.start();
	}, "dsh-unified-provider:service");
}
export { apply, inject, name };
