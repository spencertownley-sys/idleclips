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

const leaf = <path d="M10 17V9M10 9c0-3 2-5 6-5 0 4-2 6-6 6M10 11C10 8 8 6 4 6c0 4 2 5.5 6 5.5" />;

/** Verdant icon set: 20 px, 1.5 px stroke. Keys match `ResourceDef.icon`. */
export const verdantIcons: Record<string, ComponentType<IconProps>> = {
  sprouts: icon(leaf),
  nursery: icon(
    <>
      <path d="M3 13h14l-1.5 4h-11Z" />
      <path d="M10 13V8M10 8c0-2 1.5-3.5 4-3.5 0 2.5-1.5 3.5-4 3.5M10 10c0-2-1.5-3-3.5-3 0 2 1.5 3 3.5 3" />
    </>,
  ),
  canopy: icon(
    <>
      <path d="M10 18v-5" />
      <path d="M4 12a6 6 0 0 1 12 0Z" />
      <path d="M6 8a4 4 0 0 1 8 0" />
    </>,
  ),
  water: icon(<path d="M10 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9Z" />),
  supplies: icon(
    <>
      <path d="M4 7h12v9H4Z" />
      <path d="M7 7V4.5h6V7M4 11h12" />
    </>,
  ),
  goodwill: icon(
    <path d="M10 16.5s-6-3.6-6-8a3.2 3.2 0 0 1 6-1.6 3.2 3.2 0 0 1 6 1.6c0 4.4-6 8-6 8Z" />,
  ),
  sap: icon(
    <>
      <path d="M10 2.5c2.5 3.5 4 5.6 4 7.5a4 4 0 0 1-8 0c0-1.9 1.5-4 4-7.5Z" />
      <path d="M8.5 11a1.6 1.6 0 0 0 1.6 1.6" />
    </>,
  ),
  dreams: icon(
    <path d="M14.5 13.5A6 6 0 0 1 7 4a6 6 0 1 0 7.5 9.5ZM14 4l.6 1.4L16 6l-1.4.6L14 8l-.6-1.4L12 6l1.4-.6Z" />,
  ),
  almanac: icon(
    <>
      <path d="M4 4.5h5a1.5 1.5 0 0 1 1 .5 1.5 1.5 0 0 1 1-.5h5v11h-5a1.5 1.5 0 0 0-1 .5 1.5 1.5 0 0 0-1-.5H4Z" />
      <path d="M10 5v11" />
    </>,
  ),
  spores: icon(
    <>
      <circle cx="10" cy="10" r="2" />
      <circle cx="4.5" cy="6" r="1.2" />
      <circle cx="15.5" cy="6.5" r="1.2" />
      <circle cx="5.5" cy="15" r="1.2" />
      <circle cx="15" cy="14.5" r="1.2" />
    </>,
  ),
  biomass: icon(
    <>
      <path d="M3 16h14" />
      <path d="M5 16c0-4 2-7 5-8M15 16c0-4-2-7-5-8M10 16V8" />
    </>,
  ),
  ice: icon(
    <path d="M10 2.5v15M3.5 6.25l13 7.5M3.5 13.75l13-7.5M8 4l2 1.5L12 4M8 16l2-1.5 2 1.5" />,
  ),
  meltwater: icon(
    <>
      <path d="M3 8c2-1.5 3.5-1.5 5 0s3 1.5 5 0 3-1.5 4 0" />
      <path d="M3 12.5c2-1.5 3.5-1.5 5 0s3 1.5 5 0 3-1.5 4 0" />
    </>,
  ),
  soil: icon(
    <>
      <path d="M3 9h14v7H3Z" />
      <path d="M6 12h.01M10 13.5h.01M13.5 11.5h.01" />
    </>,
  ),
  warmth: icon(
    <>
      <circle cx="10" cy="10" r="3.2" />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
    </>,
  ),
  arks: icon(
    <>
      <path d="M3 11c2 4 12 4 14 0Z" />
      <path d="M10 11V4M10 4c2.5 1 3.5 3 3.5 5H10" />
    </>,
  ),
  wild: icon(
    <>
      <circle cx="10" cy="7.5" r="2" />
      <path d="M10 5.5V3M12 7.5h2.5M10 9.5V12M8 7.5H5.5M10 12v5.5M10 15c1.5-1.5 3-1.5 4-1" />
    </>,
  ),
  blight: icon(
    <>
      <circle cx="10" cy="10" r="6" strokeDasharray="2 2.2" />
      <path d="M7.5 7.5l5 5M12.5 7.5l-5 5" />
    </>,
  ),
  vigor: icon(<path d="M10 17V7M10 7l-3.5 3.5M10 7l3.5 3.5M10 3v1.5M5 4.5l1 1M15 4.5l-1 1" />),
};
