/**
 * Modular Optical Clearcoat Layer (<GlassCoat />)
 *
 * Implements Apple iOS 26 / WWDC25 Liquid Glass surface acoustics on top of
 * StudySprint's existing SDF Snell displacement refraction engine
 * (`LiquidGlassEngine.tsx` + `liquidGlass.ts`) without altering displacement math.
 *
 * Technique references:
 * - Apple Human Interface Guidelines (Materials / Liquid Glass):
 *   Functional floating chrome vs. content hierarchy, warm ambient tinting,
 *   directional overhead/trailing edge glints, and legible foreground contrast.
 * - Physically based clearcoat & grazing-angle Fresnel approximation:
 *   Uses GPU-composited masked perimeter gradients (stronger at corners and
 *   glancing silhouettes, clear over interior typography) plus soft off-center
 *   radial specular glints and a subtle lower thickness lip shadow.
 * - CSS limitation note:
 *   True real-time environment reflection would require WebGL / 3D cubemaps;
 *   here ambient color pickup comes from the live `AmbientPaperShader` behind
 *   translucent `backdrop-filter` + calibrated clearcoat gradients to stay
 *   within mobile 60fps compositor budgets (avoiding heavy multi-light SVG
 *   `feSpecularLighting` passes).
 */
export type GlassCoatVariant = "chrome" | "card" | "overlay" | "circle" | "lens";

export interface GlassCoatProps {
  variant?: GlassCoatVariant;
  glintCorner?: "top-left" | "top-right";
  className?: string;
}

export function GlassCoat({
  variant = "card",
  glintCorner = "top-left",
  className = "",
}: GlassCoatProps) {
  return (
    <span
      className={`ss-glass-coat ss-glass-coat--${variant} ss-glass-coat--${glintCorner} ${className}`.trim()}
      aria-hidden="true"
    >
      <span className="ss-glass-coat__fresnel" />
      <span className="ss-glass-coat__edge-glint" />
      <span className="ss-glass-coat__specular" />
      <span className="ss-glass-coat__bottom-lip" />
    </span>
  );
}
