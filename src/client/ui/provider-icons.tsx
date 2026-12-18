import type { ComponentType, ReactElement } from 'react'
import Icons from '@lobehub/icons/es/Ai21/components/Mono'
import Icons$1 from '@lobehub/icons/es/Ai302/components/Color'
import Icons$2 from '@lobehub/icons/es/Ai360/components/Color'
import Icons$3 from '@lobehub/icons/es/AiHubMix/components/Color'
import Icons$4 from '@lobehub/icons/es/AiMass/components/Color'
import Icons$6 from '@lobehub/icons/es/AkashChat/components/Color'
import Icons$9 from '@lobehub/icons/es/AlibabaCloud/components/Color'
import Icons$10 from '@lobehub/icons/es/AntGroup/components/Color'
import Icons$11 from '@lobehub/icons/es/Anthropic/components/Mono'
import Icons$16 from '@lobehub/icons/es/Azure/components/Color'
import Icons$17 from '@lobehub/icons/es/AzureAI/components/Color'
import Icons$18 from '@lobehub/icons/es/Baichuan/components/Color'
import Icons$21 from '@lobehub/icons/es/Bailian/components/Color'
import Icons$23 from '@lobehub/icons/es/Bedrock/components/Color'
import Icons$24 from '@lobehub/icons/es/Bfl/components/Mono'
import Icons$29 from '@lobehub/icons/es/Cerebras/components/Color'
import Icons$33 from '@lobehub/icons/es/Cloudflare/components/Color'
import Icons$34 from '@lobehub/icons/es/Cohere/components/Color'
import Icons$35 from '@lobehub/icons/es/CometAPI/components/Color'
import Icons$36 from '@lobehub/icons/es/ComfyUI/components/Color'
import Icons$41 from '@lobehub/icons/es/DeepSeek/components/Color'
import Icons$42 from '@lobehub/icons/es/Doubao/components/Color'
import Icons$43 from '@lobehub/icons/es/ElevenLabs/components/Mono'
import Icons$46 from '@lobehub/icons/es/Fal/components/Color'
import Icons$48 from '@lobehub/icons/es/Fireworks/components/Color'
import Icons$49 from '@lobehub/icons/es/FishAudio/components/Mono'
import Icons$53 from '@lobehub/icons/es/GiteeAI/components/Mono'
import Icons$54 from '@lobehub/icons/es/Github/components/Mono'
import Icons$55 from '@lobehub/icons/es/GithubCopilot/components/Mono'
import Icons$56 from '@lobehub/icons/es/Google/components/Color'
import Icons$59 from '@lobehub/icons/es/Grok/components/Mono'
import Icons$60 from '@lobehub/icons/es/Groq/components/Mono'
import Icons$61 from '@lobehub/icons/es/Higress/components/Color'
import Icons$64 from '@lobehub/icons/es/HuggingFace/components/Color'
import Icons$65 from '@lobehub/icons/es/Hunyuan/components/Color'
import Icons$71 from '@lobehub/icons/es/Infinigence/components/Color'
import Icons$72 from '@lobehub/icons/es/InternLM/components/Color'
import Icons$73 from '@lobehub/icons/es/Jina/components/Mono'
import Icons$80 from '@lobehub/icons/es/LmStudio/components/Mono'
import Icons$82 from '@lobehub/icons/es/LongCat/components/Color'
import Icons$83 from '@lobehub/icons/es/Magpie/components/Mono'
import Icons$85 from '@lobehub/icons/es/MetaAI/components/Color'
import Icons$87 from '@lobehub/icons/es/Minimax/components/Color'
import Icons$88 from '@lobehub/icons/es/Mistral/components/Color'
import Icons$89 from '@lobehub/icons/es/ModelScope/components/Color'
import Icons$90 from '@lobehub/icons/es/Moonshot/components/Mono'
import Icons$91 from '@lobehub/icons/es/Nebius/components/Mono'
import Icons$92 from '@lobehub/icons/es/NewAPI/components/Color'
import Icons$94 from '@lobehub/icons/es/Novita/components/Color'
import Icons$96 from '@lobehub/icons/es/Nvidia/components/Color'
import Icons$97 from '@lobehub/icons/es/Ollama/components/Mono'
import Icons$98 from '@lobehub/icons/es/OpenAI/components/Mono'
import Icons$99 from '@lobehub/icons/es/OpenCode/components/Mono'
import Icons$100 from '@lobehub/icons/es/OpenRouter/components/Color'
import Icons$102 from '@lobehub/icons/es/Perplexity/components/Color'
import Icons$104 from '@lobehub/icons/es/PPIO/components/Color'
import Icons$105 from '@lobehub/icons/es/Qiniu/components/Color'
import Icons$107 from '@lobehub/icons/es/Replicate/components/Mono'
import Icons$108 from '@lobehub/icons/es/SambaNova/components/Color'
import Icons$109 from '@lobehub/icons/es/Search1API/components/Color'
import Icons$111 from '@lobehub/icons/es/SenseNova/components/Color'
import Icons$112 from '@lobehub/icons/es/SiliconCloud/components/Color'
import Icons$115 from '@lobehub/icons/es/Spark/components/Color'
import Icons$118 from '@lobehub/icons/es/Stepfun/components/Mono'
import Icons$119 from '@lobehub/icons/es/Straico/components/Color'
import Icons$120 from '@lobehub/icons/es/StreamLake/components/Color'
import Icons$125 from '@lobehub/icons/es/TencentCloud/components/Color'
import Icons$127 from '@lobehub/icons/es/Together/components/Color'
import Icons$128 from '@lobehub/icons/es/TypeSafeAI/components/Mono'
import Icons$129 from '@lobehub/icons/es/Unsloth/components/Color'
import Icons$130 from '@lobehub/icons/es/Upstage/components/Color'
import Icons$132 from '@lobehub/icons/es/Vercel/components/Mono'
import Icons$133 from '@lobehub/icons/es/VertexAI/components/Color'
import Icons$134 from '@lobehub/icons/es/Vllm/components/Color'
import Icons$135 from '@lobehub/icons/es/Volcengine/components/Color'
import Icons$137 from '@lobehub/icons/es/Wenxin/components/Color'
import Icons$139 from '@lobehub/icons/es/XAI/components/Mono'
import Icons$140 from '@lobehub/icons/es/XiaomiMiMo/components/Mono'
import Icons$141 from '@lobehub/icons/es/Xinference/components/Color'
import Icons$144 from '@lobehub/icons/es/ZenMux/components/Mono'
import Icons$145 from '@lobehub/icons/es/ZeroOne/components/Color'
import Icons$146 from '@lobehub/icons/es/Zhipu/components/Color'
import neartokenLogo from '../assets/neartoken.png'

type LobeProviderIcon = ComponentType<{ size?: number | string }>

const ICONS: Record<string, LobeProviderIcon> = {
  ai21: Icons,
  ai302: Icons$1,
  ai360: Icons$2,
  aihubmix: Icons$3,
  akashchat: Icons$6,
  antgroup: Icons$10,
  anthropic: Icons$11,
  azure: Icons$16,
  azureai: Icons$17,
  baichuan: Icons$18,
  bailiancodingplan: Icons$21,
  bedrock: Icons$23,
  bfl: Icons$24,
  cerebras: Icons$29,
  chatgpt: Icons$98,
  cloudflare: Icons$33,
  cohere: Icons$34,
  cometapi: Icons$35,
  comfyui: Icons$36,
  deepseek: Icons$41,
  doubaospeech: Icons$42,
  elevenlabs: Icons$43,
  fal: Icons$46,
  fireworksai: Icons$48,
  fishaudio: Icons$49,
  giteeai: Icons$53,
  github: Icons$54,
  githubcopilot: Icons$55,
  glmcodingplan: Icons$146,
  google: Icons$56,
  groq: Icons$60,
  higress: Icons$61,
  huggingface: Icons$64,
  hunyuan: Icons$65,
  infiniai: Icons$71,
  internlm: Icons$72,
  jina: Icons$73,
  kimicodingplan: Icons$90,
  lmstudio: Icons$80,
  longcat: Icons$82,
  magpie: Icons$83,
  meta: Icons$85,
  minimax: Icons$87,
  minimaxcodingplan: Icons$87,
  mistral: Icons$88,
  modelscope: Icons$89,
  moonshot: Icons$90,
  nebius: Icons$91,
  newapi: Icons$92,
  novita: Icons$94,
  nvidia: Icons$96,
  ollama: Icons$97,
  ollamacloud: Icons$97,
  openai: Icons$98,
  opencodecodingplan: Icons$99,
  opencodezen: Icons$99,
  openrouter: Icons$100,
  perplexity: Icons$102,
  ppio: Icons$104,
  qiniu: Icons$105,
  qwen: Icons$9,
  replicate: Icons$107,
  sambanova: Icons$108,
  search1api: Icons$109,
  sensenova: Icons$111,
  siliconcloud: Icons$112,
  spark: Icons$115,
  stepfun: Icons$118,
  straico: Icons$119,
  streamlake: Icons$120,
  supergrok: Icons$59,
  taichu: Icons$4,
  tencentcloud: Icons$125,
  togetherai: Icons$127,
  typesafe: Icons$128,
  unsloth: Icons$129,
  upstage: Icons$130,
  v0: Icons$132,
  vercelaigateway: Icons$132,
  vertexai: Icons$133,
  vllm: Icons$134,
  volcengine: Icons$135,
  volcenginecodingplan: Icons$135,
  wenxin: Icons$137,
  xai: Icons$139,
  xiaomimimo: Icons$140,
  xinference: Icons$141,
  zenmux: Icons$144,
  zeroone: Icons$145,
  zhipu: Icons$146,
}

const IMAGES: Record<string, string> = {
  neartoken: neartokenLogo,
}

export function hasProviderIcon(id: string): boolean {
  return Object.hasOwn(ICONS, id) || Object.hasOwn(IMAGES, id)
}

export function ProviderLogo({ id, size = 24 }: { id: string, size?: number }): ReactElement {
  const image = IMAGES[id]
  if (image !== undefined)
    return <img src={image} alt="" width={size} height={size} className="shrink-0 rounded-[6px] object-cover" draggable={false} />
  const Icon = ICONS[id]
  if (Icon !== undefined)
    return <Icon size={size} />
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-md bg-[var(--dsw-alias-bg-layer-2)] text-[11px] font-semibold text-[var(--dsw-alias-label-secondary)]"
      style={{ width: size, height: size }}
    >
      {id.slice(0, 2).toUpperCase()}
    </span>
  )
}
