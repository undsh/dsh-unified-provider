import type { CatalogModel, CatalogProvider } from '../types/provider'

export const TOKENRIVER_PROVIDER: CatalogProvider = {
  id: 'tokenriver',
  name: 'TokenRiver',
  description: '词元之河 TokenRiver 是企业级大模型 API 网关，模型来源为国内大厂云与模型原厂直供，兼容 OpenAI / Anthropic 协议。',
  url: 'https://tokenriver.cn',
  modelsUrl: 'https://tokenriver.cn/plaza',
  checkModel: 'deepseek-v4.1-flash-1214',
  settings: {
    proxyUrl: { placeholder: 'https://api.tokenriver.cn/v1' },
    sdkType: 'openai',
    showModelFetcher: true,
    supportResponsesApi: true,
  },
}

export const TOKENRIVER_MODELS: CatalogModel[] = [
  {
    id: 'deepseek-v4.1-flash-1214',
    providerId: 'tokenriver',
    type: 'chat',
    displayName: 'DeepSeek V4.1 Flash 1214',
    description: 'DeepSeek V4.1 Flash 1214，1M 上下文、384K 最大输出，支持工具调用、推理与多模态输入。',
    abilities: { functionCall: true, reasoning: true, structuredOutput: true, vision: true },
    contextWindowTokens: 1_000_000,
    maxOutput: 393_216,
    releasedAt: '2026-12-14',
    enabled: true,
  },
]

export const TOKENRIVER_DESCRIPTIONS = {
  zh: '词元之河 TokenRiver 是企业级大模型 API 网关，模型来源为国内大厂云与模型原厂直供，兼容 OpenAI / Anthropic 协议。',
  en: 'TokenRiver is an enterprise LLM API gateway with models sourced from major domestic clouds and model vendors, compatible with OpenAI and Anthropic protocols.',
}
