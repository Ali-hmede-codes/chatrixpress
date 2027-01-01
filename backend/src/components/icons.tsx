import type { ReactNode } from 'react'

type IconProps = { className?: string }

function IconSvg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className ? `icon ${className}` : 'icon'}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function SearchIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4.2-4.2" />
    </IconSvg>
  )
}

export function MenuIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </IconSvg>
  )
}

export function CloseIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="m6 6 12 12M18 6 6 18" />
    </IconSvg>
  )
}

export function CaretDownIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className ? `icon ${className}` : 'icon'}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3.15 5.35h9.7L8 11.35 3.15 5.35Z" />
    </svg>
  )
}

export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </IconSvg>
  )
}

export function CopyIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </IconSvg>
  )
}

export function ShareIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <circle cx="17.5" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="17.5" cy="18.5" r="2.5" />
      <path d="m8.2 10.8 7.1-4M8.2 13.2l7.1 4" />
    </IconSvg>
  )
}

export function LinkIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L12 6.3" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.1-1.1" />
    </IconSvg>
  )
}

export function TrendIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </IconSvg>
  )
}

export function CheckIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="m5 12 4.5 4.5L19 7" />
    </IconSvg>
  )
}

export function PlayIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className ? `icon ${className}` : 'icon'}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
    </svg>
  )
}

export function ImageIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4.5 17.5 5-4.5 3.5 3 3-2.5 4 3.5" />
    </IconSvg>
  )
}

export function PauseIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className ? `icon ${className}` : 'icon'}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="6.5" y="5" width="4" height="14" rx="1" />
      <rect x="13.5" y="5" width="4" height="14" rx="1" />
    </svg>
  )
}

export function ReplayIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.8" />
      <path d="M4.5 4.5v4.3h4.3" />
    </IconSvg>
  )
}

/** Skip ten seconds; `forward` mirrors the arrow. */
export function SkipTenIcon({ className, forward = false }: IconProps & { forward?: boolean }) {
  return (
    <IconSvg className={className}>
      <g transform={forward ? 'translate(24 0) scale(-1 1)' : undefined}>
        <path d="M4 12.5a8 8 0 1 0 2.6-5.9L4 9" />
        <path d="M4 4.6V9h4.4" />
      </g>
      <text
        x="12"
        y="15.6"
        textAnchor="middle"
        fontSize="8"
        fontWeight="700"
        fill="currentColor"
        stroke="none"
      >
        10
      </text>
    </IconSvg>
  )
}

export function VolumeIcon({ className, muted = false }: IconProps & { muted?: boolean }) {
  return (
    <IconSvg className={className}>
      <path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4Z" fill="currentColor" />
      {muted ? (
        <path d="m16 9.5 5 5M21 9.5l-5 5" />
      ) : (
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
      )}
    </IconSvg>
  )
}

export function FullscreenIcon({ className, exit = false }: IconProps & { exit?: boolean }) {
  return (
    <IconSvg className={className}>
      {exit ? (
        <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
      ) : (
        <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
      )}
    </IconSvg>
  )
}

export function PictureInPictureIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <rect x="12" y="11.5" width="6.5" height="5" rx="0.8" fill="currentColor" stroke="none" />
    </IconSvg>
  )
}
