import type { CSSProperties } from "react";
import { GoogleIcon, type GoogleIconName } from "@/components/GoogleIcon";
import type { RankId } from "@/types/study";

const RANK_ICON_MAP: Record<RankId, GoogleIconName> = {
  initiate: "eco",
  apprentice: "menu_book",
  scholar: "school",
  specialist: "psychology",
  adept: "explore",
  virtuoso: "auto_awesome",
  master: "military_tech",
  grandmaster: "workspace_premium",
  sage: "diamond",
};

interface RankEmblemProps {
  rankId: RankId;
  accent?: string;
  size?: number;
  className?: string;
}

/**
 * Apple-style frosted glass medallion housing an official Google Material icon.
 * Crisp white specular rim, soft ambient depth, and zero cartoon illustration artifacts.
 */
export function RankEmblem({
  rankId,
  accent = "#B07024",
  size = 44,
  className = "",
}: RankEmblemProps) {
  const iconName = RANK_ICON_MAP[rankId] ?? "eco";
  const iconSize = Math.round(size * 0.48);
  const compact = size <= 28;

  return (
    <span
      className={`ss-rank-medallion ${compact ? "is-compact" : ""} ${className}`.trim()}
      style={
        {
          width: `${size}px`,
          height: `${size}px`,
          "--rank-accent": accent,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {!compact && <span className="ss-rank-medallion__ring" />}
      <span className="ss-rank-medallion__sheen" />
      <GoogleIcon
        name={iconName}
        size={iconSize}
        weight={size >= 52 ? 400 : 500}
        filled={rankId !== "initiate" && rankId !== "apprentice"}
        className="ss-rank-medallion__glyph"
      />
    </span>
  );
}
