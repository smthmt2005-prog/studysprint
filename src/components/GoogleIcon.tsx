import type { CSSProperties } from "react";

export type GoogleIconName =
  | "arrow_forward"
  | "auto_awesome"
  | "bolt"
  | "diamond"
  | "eco"
  | "edit_note"
  | "explore"
  | "flag"
  | "history"
  | "menu_book"
  | "military_tech"
  | "psychology"
  | "replay"
  | "schedule"
  | "school"
  | "style"
  | "task_alt"
  | "trending_up"
  | "tune"
  | "workspace_premium";

interface GoogleIconProps {
  name: GoogleIconName;
  size?: number;
  weight?: 300 | 400 | 500 | 600;
  filled?: boolean;
  color?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Renders an official Google Material Symbols Rounded glyph with optical sizing
 * calibrated for crisp Retina display inside frosted glass surfaces.
 */
export function GoogleIcon({
  name,
  size = 18,
  weight = 400,
  filled = false,
  color,
  className = "",
  style,
}: GoogleIconProps) {
  const opsz = Math.max(20, Math.min(48, Math.round(size)));
  return (
    <span
      className={`ss-google-icon material-symbols-rounded ${className}`.trim()}
      aria-hidden="true"
      style={{
        fontSize: `${size}px`,
        color,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' ${opsz}`,
        ...style,
      }}
    >
      {name}
    </span>
  );
}
