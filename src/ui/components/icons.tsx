import type { ReactNode } from 'react';
import type { IconProps } from '../bundle';

function Svg({ size = 20, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function TrophyIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6 3h8v4a4 4 0 0 1-8 0V3Z" />
      <path d="M6 4H3v1a3 3 0 0 0 3 3M14 4h3v1a3 3 0 0 1-3 3M10 11v3M7 17h6M8 14h4" />
    </Svg>
  );
}

export function GearIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="10" cy="10" r="2.5" />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
    </Svg>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="m4 10.5 4 4 8-9" />
    </Svg>
  );
}

export function LockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="4.5" y="9" width="11" height="8" rx="1.5" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
    </Svg>
  );
}

export function CloseIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="m5 5 10 10M15 5 5 15" />
    </Svg>
  );
}

export function BackIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 4 6 10l6 6" />
    </Svg>
  );
}

export function DotIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="10" cy="10" r="3" fill="currentColor" />
    </Svg>
  );
}

export function SpeakerIcon({ muted, ...p }: IconProps & { muted?: boolean }) {
  return (
    <Svg {...p}>
      <path d="M3 8h3l4-3.5v11L6 12H3V8Z" />
      {muted ? (
        <path d="m13 8 4 4M17 8l-4 4" />
      ) : (
        <path d="M13 7.5a3.5 3.5 0 0 1 0 5M15 5.5a6.5 6.5 0 0 1 0 9" />
      )}
    </Svg>
  );
}
