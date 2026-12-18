import type { ReactElement, SVGProps } from 'react'
import type { ClientLocaleKey, ClientTranslate } from '../locales'
import { Tooltip } from '../components/official'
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

const ABILITIES: Array<{ key: AbilityKey, labelKey: ClientLocaleKey, Icon: (props: Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> & { size?: number }) => ReactElement }> = [
  { key: 'files', labelKey: 'provider.ability.file', Icon: PaperclipAbilityIcon },
  { key: 'imageOutput', labelKey: 'provider.ability.imageOutput', Icon: ImageAbilityIcon },
  { key: 'vision', labelKey: 'provider.modelVisionLabel', Icon: EyeAbilityIcon },
  { key: 'reasoning', labelKey: 'provider.modelReasoningLabel', Icon: BrainAbilityIcon },
  { key: 'video', labelKey: 'provider.ability.video', Icon: VideoAbilityIcon },
  { key: 'audio', labelKey: 'provider.ability.audio', Icon: AudioLinesAbilityIcon },
  { key: 'search', labelKey: 'provider.ability.search', Icon: SearchAbilityIcon },
  { key: 'functionCall', labelKey: 'provider.modelFunctionCallLabel', Icon: WrenchAbilityIcon },
]

export function ModelAbilityIcons({ abilities, t }: { abilities?: Record<string, unknown>, t: ClientTranslate }): ReactElement | null {
  const active = ABILITIES.filter(ability => abilities?.[ability.key] === true)
  if (active.length === 0)
    return null
  return (
    <span className="inline-flex items-center gap-1">
      {active.map(({ key, labelKey, Icon }) => {
        const label = t(labelKey)
        return (
          <Tooltip key={key} label={label} side="top" portal>
            <span aria-label={label} className="inline-flex items-center text-[var(--dsw-alias-label-tertiary)]">
              <Icon size={14} />
            </span>
          </Tooltip>
        )
      })}
    </span>
  )
}
