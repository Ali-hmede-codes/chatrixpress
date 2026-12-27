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

/** Rising line, drawn right to left to match the reading direction. */
export function TrendingIcon({ className }: IconProps) {
  return (
    <IconSvg className={className}>
      <path d="m21 17-7.5-7.5-4.5 4.5L3 8" />
      <path d="M3 13V8h5" />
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
