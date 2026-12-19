/*
 * Fresh Apple Liquid Glass Duotone Icon Set
 * From Uiverse.io by narmesh_sah - https://uiverse.io/narmesh_sah/purple-quail-14
 * MIT License, Copyright (c) narmesh_sah (Narmesh Kumar Sah)
 *
 * Drop-in typed React SVG icons inspired by Apple's iOS Liquid Glass aesthetic:
 * plump rounded silhouettes, translucent hierarchical duotone glass fills
 * (echoing the source's fill-opacity=".16" frosted grid and solid rounded
 * controls), currentColor contrast in light and dark modes, and zero colliding
 * SVG element IDs.
 */

import type { ReactNode, SVGProps } from "react";

export interface AppleIconProps extends SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  color?: string;
}

function normalizeStroke(strokeWidth: number | string | undefined, fallback: number): number {
  if (typeof strokeWidth === "number" && Number.isFinite(strokeWidth)) {
    return strokeWidth;
  }
  if (typeof strokeWidth === "string") {
    const parsed = parseFloat(strokeWidth);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function IconFrame({
  size = 18,
  color = "currentColor",
  className = "",
  variant,
  children,
  ...rest
}: Omit<AppleIconProps, "strokeWidth"> & { variant?: string; children: ReactNode }) {
  const hasLabel = Boolean(rest["aria-label"] || rest["aria-labelledby"]);
  const classes = ["ss-ag-icon", variant ? `ss-ag-icon--${variant}` : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      color={color}
      className={classes}
      focusable="false"
      aria-hidden={rest["aria-hidden"] ?? (hasLabel ? undefined : true)}
      {...rest}
    >
      {children}
    </svg>
  );
}

/* --- Navigation & Workspace --- */

/** Frosted 2x2 rounded squircle grid adapted from purple-quail-14's "new" icon */
export function LayoutGrid({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="4.2" fill="currentColor" fillOpacity="0.16" />
      <rect x="3.9" y="3.9" width="7.2" height="7.2" rx="2.6" fill="currentColor" fillOpacity="0.22" />
      <rect x="12.9" y="12.9" width="7.2" height="7.2" rx="2.6" fill="currentColor" fillOpacity="0.22" />
      <rect x="3" y="3" width="18" height="18" rx="4.2" stroke="currentColor" strokeWidth={sw} />
      <path d="M3 12H21M12 3V21" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
    </IconFrame>
  );
}

/** Rounded architectural home adapted from purple-quail-14's "home" icon */
export function Home({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M3.5 10.6C3.5 9.95 3.8 9.33 4.3 8.92L10.7 3.72C11.46 3.1 12.54 3.1 13.3 3.72L19.7 8.92C20.2 9.33 20.5 9.95 20.5 10.6V18.4C20.5 19.84 19.34 21 17.9 21H15.2A1 1 0 0 1 14.2 20V16.2C14.2 14.98 13.22 14 12 14C10.78 14 9.8 14.98 9.8 16.2V20A1 1 0 0 1 8.8 21H6.1C4.66 21 3.5 19.84 3.5 18.4V10.6Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <rect x="10.25" y="15.25" width="3.5" height="5.25" rx="1.75" fill="currentColor" fillOpacity="0.35" />
    </IconFrame>
  );
}

/** Circular frosted-lens search adapted from purple-quail-14's "search-bar" icon */
export function Search({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2);
  return (
    <IconFrame variant="search" {...props}>
      <circle cx="11" cy="11" r="7.5" fill="currentColor" fillOpacity="0.16" />
      <circle cx="11" cy="11" r="7.5" stroke="currentColor" strokeWidth={sw} />
      <path d="M16.55 16.55L20.75 20.75" stroke="currentColor" strokeWidth={sw + 0.15} strokeLinecap="round" />
    </IconFrame>
  );
}

export function BookOpen({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M2.75 6.4C2.75 5.2 3.7 4.25 4.9 4.25H7.2C9.85 4.25 12 6.05 12 8.25V19.5C10.95 18.1 9.1 17.35 7 17.35H4.9C3.7 17.35 2.75 16.4 2.75 15.2V6.4Z"
        fill="currentColor"
        fillOpacity="0.24"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path
        d="M21.25 6.4C21.25 5.2 20.3 4.25 19.1 4.25H16.8C14.15 4.25 12 6.05 12 8.25V19.5C13.05 18.1 14.9 17.35 17 17.35H19.1C20.3 17.35 21.25 16.4 21.25 15.2V6.4Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path d="M6 8.6H8.6M15.4 8.6H18" stroke="currentColor" strokeWidth={1.5} strokeOpacity="0.55" strokeLinecap="round" />
    </IconFrame>
  );
}

/** Stacked Apple deck inspired by purple-quail-14's "library" tab icon */
export function Layers({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="6.5" y="3.4" width="11" height="2.3" rx="1.15" fill="currentColor" fillOpacity="0.42" />
      <rect x="4.5" y="6.85" width="15" height="2.3" rx="1.15" fill="currentColor" fillOpacity="0.68" />
      <rect
        x="2.75"
        y="10.4"
        width="18.5"
        height="10.1"
        rx="3.4"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth={sw}
      />
      <path d="M8.4 15.45H15.6" stroke="currentColor" strokeWidth={sw} strokeOpacity="0.72" strokeLinecap="round" />
    </IconFrame>
  );
}

export function Calendar({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="3" y="4.75" width="18" height="16.25" rx="3.8" fill="currentColor" fillOpacity="0.16" />
      <path
        d="M3 8.55C3 6.45 4.7 4.75 6.8 4.75H17.2C19.3 4.75 21 6.45 21 8.55V10H3V8.55Z"
        fill="currentColor"
        fillOpacity="0.34"
      />
      <rect x="3" y="4.75" width="18" height="16.25" rx="3.8" stroke="currentColor" strokeWidth={sw} />
      <path d="M3 10H21M8 2.85V6.1M16 2.85V6.1" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
    </IconFrame>
  );
}

export function CalendarDays({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="3" y="4.75" width="18" height="16.25" rx="3.8" fill="currentColor" fillOpacity="0.16" />
      <path
        d="M3 8.55C3 6.45 4.7 4.75 6.8 4.75H17.2C19.3 4.75 21 6.45 21 8.55V10H3V8.55Z"
        fill="currentColor"
        fillOpacity="0.34"
      />
      <rect x="3" y="4.75" width="18" height="16.25" rx="3.8" stroke="currentColor" strokeWidth={sw} />
      <path d="M3 10H21M8 2.85V6.1M16 2.85V6.1" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
      <circle cx="8.2" cy="13.8" r="1.1" fill="currentColor" />
      <circle cx="12" cy="13.8" r="1.1" fill="currentColor" />
      <circle cx="15.8" cy="13.8" r="1.1" fill="currentColor" fillOpacity="0.55" />
      <circle cx="8.2" cy="17.2" r="1.1" fill="currentColor" fillOpacity="0.55" />
      <circle cx="12" cy="17.2" r="1.1" fill="currentColor" fillOpacity="0.55" />
    </IconFrame>
  );
}

export function CalendarCheck2({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="3" y="4.75" width="18" height="16.25" rx="3.8" fill="currentColor" fillOpacity="0.16" />
      <path
        d="M3 8.55C3 6.45 4.7 4.75 6.8 4.75H17.2C19.3 4.75 21 6.45 21 8.55V10H3V8.55Z"
        fill="currentColor"
        fillOpacity="0.34"
      />
      <rect x="3" y="4.75" width="18" height="16.25" rx="3.8" stroke="currentColor" strokeWidth={sw} />
      <path d="M3 10H21M8 2.85V6.1M16 2.85V6.1" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
      <path
        d="M8.85 15.35L10.95 17.4L15.25 13.15"
        stroke="currentColor"
        strokeWidth={sw + 0.15}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IconFrame>
  );
}

export function Timer({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <circle cx="12" cy="13.25" r="7.75" fill="currentColor" fillOpacity="0.16" />
      <path d="M12 13.25V5.5A7.75 7.75 0 0 1 17.5 7.8L12 13.25Z" fill="currentColor" fillOpacity="0.22" />
      <circle cx="12" cy="13.25" r="7.75" stroke="currentColor" strokeWidth={sw} />
      <path d="M9.5 2.75H14.5M12 2.75V5.3M17.8 6.4L19.4 4.8" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
      <path d="M12 13.25L15.2 10.05" stroke="currentColor" strokeWidth={sw + 0.1} strokeLinecap="round" />
      <circle cx="12" cy="13.25" r="1.25" fill="currentColor" />
    </IconFrame>
  );
}

export function Clock({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <circle cx="12" cy="12" r="8.75" fill="currentColor" fillOpacity="0.18" />
      <circle cx="12" cy="12" r="8.75" stroke="currentColor" strokeWidth={sw} />
      <path
        d="M12 7.4V12L15.3 13.9"
        stroke="currentColor"
        strokeWidth={sw + 0.15}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    </IconFrame>
  );
}

export function ListChecks({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="3" y="4.25" width="5.5" height="5.5" rx="1.9" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth={sw} />
      <path d="M4.65 7.05L5.55 7.95L7.1 6.2" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <rect x="3" y="14.25" width="5.5" height="5.5" rx="1.9" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={sw} />
      <path d="M4.65 17.05L5.55 17.95L7.1 16.2" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <rect x="11.2" y="5.85" width="9.8" height="2.3" rx="1.15" fill="currentColor" />
      <rect x="11.2" y="10.85" width="7.2" height="2.3" rx="1.15" fill="currentColor" fillOpacity="0.52" />
      <rect x="11.2" y="15.85" width="9.8" height="2.3" rx="1.15" fill="currentColor" />
    </IconFrame>
  );
}

export function Target({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <circle cx="12" cy="12" r="8.75" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth={sw} />
      <circle cx="12" cy="12" r="5.3" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth={sw} strokeOpacity="0.72" />
      <circle cx="12" cy="12" r="2.25" fill="currentColor" />
    </IconFrame>
  );
}

export function BarChart3({ ...props }: AppleIconProps) {
  return (
    <IconFrame variant="solid" {...props}>
      <rect x="3.5" y="11.5" width="4.4" height="9" rx="2.1" fill="currentColor" fillOpacity="0.45" />
      <rect x="9.8" y="7.25" width="4.4" height="13.25" rx="2.1" fill="currentColor" fillOpacity="0.72" />
      <rect x="16.1" y="3.5" width="4.4" height="17" rx="2.1" fill="currentColor" />
    </IconFrame>
  );
}

export function Zap({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(1.9, normalizeStroke(strokeWidth, 1.7));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M12.95 2.95L4.7 12.85C4.26 13.38 4.64 14.2 5.33 14.2H11.05L10.3 20.4C10.2 21.18 11.16 21.58 11.66 20.98L19.32 11.15C19.75 10.6 19.36 9.8 18.66 9.8H13.08L13.9 3.55C14 2.78 13.45 2.38 12.95 2.95Z"
        fill="currentColor"
        fillOpacity="0.26"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path
        d="M12.65 5.4L7.45 12.45H12.05L11.55 18.05L16.55 11.55H12L12.65 5.4Z"
        fill="currentColor"
        fillOpacity="0.75"
      />
    </IconFrame>
  );
}

export function Flame({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(1.9, normalizeStroke(strokeWidth, 1.7));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M12.35 2.85C12.1 2.5 11.55 2.65 11.5 3.1C11.15 6.3 8.8 7.75 7.2 10.1C5.9 12 5.25 13.75 5.25 15.15C5.25 18.85 8.27 21.35 12 21.35C15.73 21.35 18.75 18.85 18.75 15.15C18.75 11.55 15.8 7.6 12.35 2.85Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path
        d="M12 12.2C10.95 13.7 9.7 14.95 9.7 16.45C9.7 17.78 10.73 18.8 12 18.8C13.27 18.8 14.3 17.78 14.3 16.45C14.3 14.95 13.05 13.7 12 12.2Z"
        fill="currentColor"
        fillOpacity="0.82"
      />
    </IconFrame>
  );
}

export function Settings({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(1.9, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M10.325 4.317C10.751 2.561 13.249 2.561 13.675 4.317A1.724 1.724 0 0 0 16.248 5.383C17.791 4.443 19.558 6.209 18.618 7.753A1.724 1.724 0 0 0 19.683 10.325C21.439 10.751 21.439 13.249 19.683 13.675A1.724 1.724 0 0 0 18.617 16.248C19.557 17.791 17.791 19.558 16.247 18.618A1.724 1.724 0 0 0 13.675 19.683C13.249 21.439 10.751 21.439 10.325 19.683A1.724 1.724 0 0 0 7.752 18.617C6.209 19.557 4.442 17.791 5.382 16.247A1.724 1.724 0 0 0 4.317 13.675C2.561 13.249 2.561 10.751 4.317 10.325A1.724 1.724 0 0 0 5.383 7.752C4.443 6.209 6.209 4.442 7.753 5.382A1.724 1.724 0 0 0 10.325 4.317Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth={sw} />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" fillOpacity="0.45" />
    </IconFrame>
  );
}

export function Bell({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M6.2 10.2C6.2 6.85 8.8 4.2 12 4.2C15.2 4.2 17.8 6.85 17.8 10.2C17.8 13.35 18.75 15.1 19.65 16.05C20.1 16.52 19.76 17.3 19.1 17.3H4.9C4.24 17.3 3.9 16.52 4.35 16.05C5.25 15.1 6.2 13.35 6.2 10.2Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path
        d="M9.6 19.4C10.1 20.38 10.98 21 12 21C13.02 21 13.9 20.38 14.4 19.4"
        stroke="currentColor"
        strokeWidth={sw + 0.1}
        strokeLinecap="round"
      />
      <circle cx="12" cy="3.1" r="1" fill="currentColor" fillOpacity="0.7" />
    </IconFrame>
  );
}

export function Command({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2.1, normalizeStroke(strokeWidth, 1.85));
  return (
    <IconFrame variant="glass" {...props}>
      <circle cx="6.25" cy="6.25" r="2.75" fill="currentColor" fillOpacity="0.18" />
      <circle cx="17.75" cy="6.25" r="2.75" fill="currentColor" fillOpacity="0.18" />
      <circle cx="6.25" cy="17.75" r="2.75" fill="currentColor" fillOpacity="0.18" />
      <circle cx="17.75" cy="17.75" r="2.75" fill="currentColor" fillOpacity="0.18" />
      <path
        d="M17.75 3.5A2.75 2.75 0 0 0 15 6.25V17.75A2.75 2.75 0 1 0 17.75 15H6.25A2.75 2.75 0 1 0 9 17.75V6.25A2.75 2.75 0 1 0 6.25 9H17.75A2.75 2.75 0 0 0 17.75 3.5Z"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
    </IconFrame>
  );
}

export function FileText({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.75));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M5 5.4C5 4.07 6.07 3 7.4 3H13.6L19 8.4V18.6C19 19.93 17.93 21 16.6 21H7.4C6.07 21 5 19.93 5 18.6V5.4Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path
        d="M13.5 3.1V6.8C13.5 7.74 14.26 8.5 15.2 8.5H18.9L13.5 3.1Z"
        fill="currentColor"
        fillOpacity="0.34"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path d="M8.75 12.6H15.25M8.75 16H13" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
    </IconFrame>
  );
}

/* --- Media & Timer Controls --- */

/** Plump rounded play triangle directly inspired by purple-quail-14's "play" icon */
export function Play({ ...props }: AppleIconProps) {
  return (
    <IconFrame variant="solid" {...props}>
      <path
        d="M6.85 5.65C6.85 4.16 8.46 3.23 9.75 3.97L18.92 9.25C20.22 10 20.22 14 18.92 14.75L9.75 20.03C8.46 20.77 6.85 19.84 6.85 18.35V5.65Z"
        fill="currentColor"
      />
    </IconFrame>
  );
}

export function Pause({ ...props }: AppleIconProps) {
  return (
    <IconFrame variant="solid" {...props}>
      <rect x="5.5" y="4" width="4.75" height="16" rx="2.375" fill="currentColor" />
      <rect x="13.75" y="4" width="4.75" height="16" rx="2.375" fill="currentColor" />
    </IconFrame>
  );
}

export function Square({ ...props }: AppleIconProps) {
  return (
    <IconFrame variant="solid" {...props}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="4.2" fill="currentColor" />
    </IconFrame>
  );
}

export function Shuffle({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2.1, normalizeStroke(strokeWidth, 1.9));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M3.5 17.5H6.6C8.15 17.5 9.55 16.65 10.3 15.25L13.7 8.75C14.45 7.35 15.85 6.5 17.4 6.5H20.2"
        stroke="currentColor"
        strokeOpacity="0.52"
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <path
        d="M17.8 4.1L20.5 6.5L17.8 8.9"
        stroke="currentColor"
        strokeOpacity="0.52"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 6.5H6.6C8.15 6.5 9.55 7.35 10.3 8.75L13.7 15.25C14.45 16.65 15.85 17.5 17.4 17.5H20.2"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <path
        d="M17.8 15.1L20.5 17.5L17.8 19.9"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IconFrame>
  );
}

export function RotateCcw({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2.2, normalizeStroke(strokeWidth, 1.95));
  return (
    <IconFrame variant="glass" {...props}>
      <circle cx="12" cy="12.4" r="6.8" fill="currentColor" fillOpacity="0.1" />
      <path
        d="M4.2 12.2A7.8 7.8 0 1 0 6.55 6.65L4.1 8.85"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 4.55V8.95H8.4"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IconFrame>
  );
}

/* --- Actions & Status --- */

export function CheckCircle2({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.85));
  return (
    <IconFrame variant="glass" {...props}>
      <circle cx="12" cy="12" r="8.75" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth={sw} />
      <path
        d="M8.5 12.25L10.9 14.65L15.65 9.65"
        stroke="currentColor"
        strokeWidth={sw + 0.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IconFrame>
  );
}

export function Eye({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M2.6 12C4.25 8.15 7.75 5.85 12 5.85C16.25 5.85 19.75 8.15 21.4 12C19.75 15.85 16.25 18.15 12 18.15C7.75 18.15 4.25 15.85 2.6 12Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </IconFrame>
  );
}

export function EyeOff({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M2.6 12C4.25 8.15 7.75 5.85 12 5.85C13.65 5.85 15.18 6.2 16.5 6.82M21.4 12C19.75 15.85 16.25 18.15 12 18.15C10.2 18.15 8.55 17.74 7.15 17"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.8" fill="currentColor" fillOpacity="0.32" />
      <path d="M3.75 3.75L20.25 20.25" stroke="currentColor" strokeWidth={sw + 0.1} strokeLinecap="round" />
    </IconFrame>
  );
}

export function Download({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2.1, normalizeStroke(strokeWidth, 1.85));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="3.5" y="14.5" width="17" height="5.5" rx="2.6" fill="currentColor" fillOpacity="0.2" />
      <path
        d="M4 15.5V17.4C4 18.84 5.16 20 6.6 20H17.4C18.84 20 20 18.84 20 17.4V15.5"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <path
        d="M12 3.8V14.5M8.1 10.9L12 14.8L15.9 10.9"
        stroke="currentColor"
        strokeWidth={sw + 0.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IconFrame>
  );
}

export function Upload({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2.1, normalizeStroke(strokeWidth, 1.85));
  return (
    <IconFrame variant="glass" {...props}>
      <rect x="3.5" y="14.5" width="17" height="5.5" rx="2.6" fill="currentColor" fillOpacity="0.2" />
      <path
        d="M4 15.5V17.4C4 18.84 5.16 20 6.6 20H17.4C18.84 20 20 18.84 20 17.4V15.5"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <path
        d="M12 14.8V4.1M8.1 7.7L12 3.8L15.9 7.7"
        stroke="currentColor"
        strokeWidth={sw + 0.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </IconFrame>
  );
}

export function Edit3({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M14.7 4.7C15.55 3.85 16.95 3.85 17.8 4.7L19.3 6.2C20.15 7.05 20.15 8.45 19.3 9.3L9.65 18.95L4.5 20L5.55 14.85L14.7 4.7Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path d="M12.9 6.6L17.4 11.1M12.5 20H19.75" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
    </IconFrame>
  );
}

export function Trash2({ strokeWidth, ...props }: AppleIconProps) {
  const sw = Math.min(2, normalizeStroke(strokeWidth, 1.8));
  return (
    <IconFrame variant="glass" {...props}>
      <path
        d="M5.75 7.2H18.25L17.45 18.1C17.34 19.55 16.13 20.65 14.68 20.65H9.32C7.87 20.65 6.66 19.55 6.55 18.1L5.75 7.2Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path d="M3.75 6.9H20.25" stroke="currentColor" strokeWidth={sw + 0.1} strokeLinecap="round" />
      <path
        d="M8.8 6.8V5.1C8.8 4.1 9.6 3.3 10.6 3.3H13.4C14.4 3.3 15.2 4.1 15.2 5.1V6.8"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <path d="M10.1 11.1V16.4M13.9 11.1V16.4" stroke="currentColor" strokeWidth={1.65} strokeOpacity="0.72" strokeLinecap="round" />
    </IconFrame>
  );
}

/* --- Crisp Rounded Symbols & Directional Glyphs --- */

export function Plus({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.35);
  return (
    <IconFrame variant="glyph" {...props}>
      <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
    </IconFrame>
  );
}

export function Minus({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.35);
  return (
    <IconFrame variant="glyph" {...props}>
      <path d="M5.25 12H18.75" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
    </IconFrame>
  );
}

export function X({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.3);
  return (
    <IconFrame variant="glyph" {...props}>
      <path d="M6.25 6.25L17.75 17.75M17.75 6.25L6.25 17.75" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
    </IconFrame>
  );
}

export function Check({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.5);
  return (
    <IconFrame variant="glyph" {...props}>
      <path d="M5 12.6L9.7 17.25L19 7.25" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </IconFrame>
  );
}

export function ArrowRight({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.2);
  return (
    <IconFrame variant="glyph-right" {...props}>
      <path d="M4.75 12H18.75M13.25 6.5L18.95 12L13.25 17.5" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </IconFrame>
  );
}

export function ArrowLeft({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.2);
  return (
    <IconFrame variant="glyph-left" {...props}>
      <path d="M19.25 12H5.25M10.75 6.5L5.05 12L10.75 17.5" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </IconFrame>
  );
}

export function ChevronRight({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.25);
  return (
    <IconFrame variant="glyph-right" {...props}>
      <path d="M9.25 6.25L15.1 12L9.25 17.75" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </IconFrame>
  );
}

export function ChevronLeft({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.25);
  return (
    <IconFrame variant="glyph-left" {...props}>
      <path d="M14.75 6.25L8.9 12L14.75 17.75" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </IconFrame>
  );
}

export function ChevronDown({ strokeWidth, ...props }: AppleIconProps) {
  const sw = normalizeStroke(strokeWidth, 2.25);
  return (
    <IconFrame variant="glyph" {...props}>
      <path d="M6.25 9.25L12 15.1L17.75 9.25" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
    </IconFrame>
  );
}

export function MoreHorizontal({ ...props }: AppleIconProps) {
  return (
    <IconFrame variant="solid" {...props}>
      <circle cx="5.75" cy="12" r="2" fill="currentColor" fillOpacity="0.72" />
      <circle cx="12" cy="12" r="2.1" fill="currentColor" />
      <circle cx="18.25" cy="12" r="2" fill="currentColor" fillOpacity="0.72" />
    </IconFrame>
  );
}
