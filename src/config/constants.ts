/**
 * 前端可见性开关：只隐藏尚未被 DSH 支持的能力入口，不删除状态、数据模型或后端逻辑。
 * 后续 DSH 提供对应协议/界面时，把相应常量改为 true 即可恢复。
 */

/**
 * 媒体/生成类模型（image、video、embedding、tts、text2music、realtime、decision）。
 * DSH 0.3.0-rc.3 只有 chat LLM 调用契约，没有这些模型的执行/展示链路；展示它们会让人误以为可用。
 * ASR 不在这里隐藏：它通过官方 voice-input bundle 的 speechToText 服务工作，并有独立集成。
 */
export const SHOW_MEDIA_MODEL_TYPES = false

/**
 * 仅包含被隐藏媒体模型的提供商卡片（如 Fal、ElevenLabs、TTS 专属供应商）。
 * 没有可见模型类型的提供商在 DSH 中没有可用入口，隐藏卡片避免打开后只能看到空列表。
 */
export const SHOW_MEDIA_ONLY_PROVIDERS = false

/**
 * 模型编辑器里的「模型类型」选择器。
 * DSH 的 llm-pi-ai profile 只接受对话模型；允许改成图片/视频/其他类型只会保存一份 DSH 不会消费的配置。
 */
export const SHOW_MODEL_TYPE_SELECTOR = false

/**
 * 模型编辑器里的「最大上下文窗口」输入。
 * 该值仍保存在模型状态并映射给 pi-ai，但 DSH 没有与 LobeHub 对等的模型容量编辑界面；
 * 按产品决定先从 UI 隐藏，避免把未验证的编辑入口展示为已支持能力。
 */
export const SHOW_MODEL_CONTEXT_WINDOW_FIELD = false

/**
 * 模型编辑器里的「最大输出 Token」输入。隐藏原因同 SHOW_MODEL_CONTEXT_WINDOW_FIELD。
 */
export const SHOW_MODEL_MAX_OUTPUT_FIELD = false

/**
 * 模型编辑器里的「扩展参数」选择器与已选 chips。
 * LobeHub 的 extendParams 是给 LobeHub 自己的聊天控制项用的 flags；DSH pi-ai profile 不消费这些 flags，
 * 在这里展示会让用户误以为它们会改变请求。仅隐藏 UI，已有 settings.extendParams 数据仍保留。
 */
export const SHOW_EXTEND_PARAMS = false

/** 当前 DSH 真正能消费的模型类型；ASR 通过官方 speechToText 服务接入。 */
export const DSH_VISIBLE_MODEL_TYPES = ['chat', 'asr'] as const

export function isModelTypeVisible(type: string): boolean {
  return SHOW_MEDIA_MODEL_TYPES || (DSH_VISIBLE_MODEL_TYPES as readonly string[]).includes(type)
}
