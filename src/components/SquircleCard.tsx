/**
 * From Uiverse.io by adamgiebl - https://uiverse.io/adamgiebl/horrible-rabbit-39
 * MIT License, Copyright (c) adamgiebl (Adam Giebl)
 *
 * Reusable translucent, refractive Liquid Glass squircle surface adapted from
 * adamgiebl/horrible-rabbit-39. Composes `.glass-base` so LiquidGlassEngine
 * automatically attaches a matching SDF Snell displacement map on Chromium
 * while preserving the frosted-glass fallback on Safari and Firefox.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { GlassCoat } from "@/components/GlassCoat";
import type { GlassProfileName } from "@/utils/liquidGlass";

export type SquircleCardSize = "lg" | "md" | "sm";
export type SquircleCardElement = "div" | "section" | "article" | "aside";

export interface SquircleCardProps extends HTMLAttributes<HTMLElement> {
  as?: SquircleCardElement;
  size?: SquircleCardSize;
  glassProfile?: GlassProfileName;
  children?: ReactNode;
}

export function SquircleCard({
  as: Tag = "div",
  size = "lg",
  glassProfile,
  className = "",
  children,
  ...rest
}: SquircleCardProps) {
  const classes = `glass-base ss-coat-host ss-squircle-card ss-squircle-card--${size} ${className}`.trim();
  return (
    <Tag
      className={classes}
      data-glass-profile={glassProfile ?? (size === "sm" ? "chrome" : "card")}
      {...rest}
    >
      <GlassCoat variant={size === "sm" ? "chrome" : "card"} />
      {children}
    </Tag>
  );
}
