import type { ReactElement, SVGProps } from 'react'

type AbilityIconProps = Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> & { size?: number }

function IconBase({ size = 14, children, ...props }: AbilityIconProps & { children: ReactElement | ReactElement[] }): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

export function EyeAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <path d="M2.062 12.348a1 1 0 0 1 0-.696a10.75 10.75 0 0 1 19.876 0a1 1 0 0 1 0 .696a10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </IconBase>
  )
}

export function BrainAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <path d="M12 18V5m3 8a4.17 4.17 0 0 1-3-4a4.17 4.17 0 0 1-3 4m8.707-6.706A3 3 0 1 0 12 5a3 3 0 1 0-5.707 1.294" />
      <path d="M17.996 5.125a4 4 0 0 1 2.526 5.77" />
      <path d="M18 18a4 4 0 0 0 2-7.465" />
      <path d="M19.967 17.482a4 4 0 1 1-7.967.517a4 4 0 1 1-7.967-.517" />
      <path d="M6 18a4 4 0 0 1-2-7.465" />
      <path d="M6.004 5.125a4 4 0 0 0-2.526 5.77" />
    </IconBase>
  )
}

export function WrenchAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z" />
    </IconBase>
  )
}

export function ImageAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15l-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </IconBase>
  )
}

export function AudioLinesAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <path d="M2 10v3m4-7v11m4-14v18m4-13v7m4-10v13m4-8v3" />
    </IconBase>
  )
}

export function VideoAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <path d="m16 13l5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
      <rect width="14" height="12" x="2" y="6" rx="2" />
    </IconBase>
  )
}

export function PaperclipAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <path d="m16 6l-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551" />
    </IconBase>
  )
}

export function SearchAbilityIcon(props: AbilityIconProps): ReactElement {
  return (
    <IconBase {...props}>
      <path d="m21 21l-4.34-4.34" />
      <circle cx="11" cy="11" r="8" />
    </IconBase>
  )
}
