import type { ReactElement, SVGProps } from 'react'
import type { ClientLocaleKey, ClientTranslate } from '../locales'
import { Tag, Tooltip } from '../components/official'
import {
  AudioLinesAbilityIcon,
  BrainAbilityIcon,
  EyeAbilityIcon,
  ImageAbilityIcon,
  PaperclipAbilityIcon,
  SearchAbilityIcon,
  VideoAbilityIcon,
  WrenchAbilityIcon,
} from './ability-icons'

type AbilityKey = 'files' | 'imageOutput' | 'vision' | 'reasoning' | 'video' | 'audio' | 'functionCall' | 'search'

type AbilityTone = 'success' | 'info' | 'warning' | 'neutral'

const ABILITIES: Array<{ key: AbilityKey, labelKey: ClientLocaleKey, tone: AbilityTone, Icon: (props: Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> & { size?: number }) => ReactElement }> = [
  { key: 'files', labelKey: 'provider.ability.file', tone: 'success', Icon: PaperclipAbilityIcon },
  { key: 'imageOutput', labelKey: 'provider.ability.imageOutput', tone: 'success', Icon: ImageAbilityIcon },
  { key: 'vision', labelKey: 'provider.modelVisionLabel', tone: 'success', Icon: EyeAbilityIcon },
  { key: 'reasoning', labelKey: 'provider.modelReasoningLabel', tone: 'info', Icon: BrainAbilityIcon },
  { key: 'video', labelKey: 'provider.ability.video', tone: 'warning', Icon: VideoAbilityIcon },
  { key: 'audio', labelKey: 'provider.ability.audio', tone: 'warning', Icon: AudioLinesAbilityIcon },
  { key: 'search', labelKey: 'provider.ability.search', tone: 'neutral', Icon: SearchAbilityIcon },
  { key: 'functionCall', labelKey: 'provider.modelFunctionCallLabel', tone: 'info', Icon: WrenchAbilityIcon },
]

export function ModelAbilityIcons({ abilities, t }: { abilities?: Record<string, unknown>, t: ClientTranslate }): ReactElement | null {
  const active = ABILITIES.filter(ability => abilities?.[ability.key] === true)
  if (active.length === 0)
    return null
  return (
    <span className="inline-flex items-center gap-0.5">
      {active.map(({ key, labelKey, tone, Icon }) => {
        const label = t(labelKey)
        return (
          <Tooltip key={key} label={label} side="top" portal>
            <span aria-label={label} className="inline-flex">
              <Tag tone={tone} className="h-5! w-5! justify-center p-0!">
                <Icon size={12} />
              </Tag>
            </span>
          </Tooltip>
        )
      })}
    </span>
  )
}
