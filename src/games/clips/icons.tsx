import type { ComponentType, ReactNode } from 'react';
import type { IconProps } from '../../ui/bundle';

function icon(children: ReactNode): ComponentType<IconProps> {
  return function Icon({ size = 20, className }: IconProps) {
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
  };
}

/** IdleClips icon set: 20 px, 1.5 px stroke. Keys match `ResourceDef.icon`. */
export const clipsIcons: Record<string, ComponentType<IconProps>> = {
  clips: icon(
    <path d="M7 14V6.5a3 3 0 0 1 6 0V14a1.8 1.8 0 0 1-3.6 0V7.5M13 8v6.5a4.3 4.3 0 0 1-2 3.3" />,
  ),
  stock: icon(
    <>
      <path d="M3 7l7-3.5L17 7v6.5L10 17l-7-3.5Z" />
      <path d="M3 7l7 3.5L17 7M10 10.5V17" />
    </>,
  ),
  wire: icon(
    <>
      <circle cx="9" cy="10" r="5.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="M14.5 10H18" />
    </>,
  ),
  cash: icon(
    <>
      <path d="M10 3v14M13.5 6.2c-.7-1-1.9-1.5-3.5-1.5-2 0-3.3 1-3.3 2.5 0 3.6 7 1.7 7 5.4 0 1.6-1.4 2.7-3.7 2.7-1.8 0-3.1-.6-3.8-1.8" />
    </>,
  ),
  trust: icon(
    <>
      <path d="M10 2.8 16 5v4.800c0 3.5-2.4 6.2-6 7.4-3.6-1.2-6-3.9-6-7.400V5Z" />
      <path d="m7.3 10 2 2 3.5-4" />
    </>,
  ),
  cycles: icon(
    <>
      <rect x="5.5" y="5.5" width="9" height="9" rx="1" />
      <path d="M8 3v2.500M12 3v2.500M8 14.500V17M12 14.500V17M3 8h2.500M3 12h2.500M14.5 8H17M14.5 12H17" />
    </>,
  ),
  insight: icon(
    <>
      <path d="M7.5 13.500a5 5 0 1 1 5 0V15h-5Z" />
      <path d="M8 17.500h4" />
    </>,
  ),
  foresight: icon(
    <>
      <path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5Z" />
      <circle cx="10" cy="10" r="2.2" />
    </>,
  ),
  gifts: icon(
    <>
      <rect x="3.5" y="8" width="13" height="8.5" rx="1" />
      <path d="M3.5 11h13M10 8v8.500M10 8C8.5 8 6.5 7 7 5.3 7.6 3.5 10 5 10 8Zm0 0c1.5 0 3.5-1 3-2.700C12.4 3.5 10 5 10 8Z" />
    </>,
  ),
  renown: icon(
    <path d="m10 2.5 2.3 4.7 5.2.8-3.7 3.6.9 5.200L10 14.300l-4.7 2.5.9-5.200L2.5 8l5.2-.8Z" />,
  ),
};
