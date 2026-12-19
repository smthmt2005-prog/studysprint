import { GrainGradient } from "@paper-design/shaders-react";
import { useReducedMotion } from "framer-motion";
import { Component, memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

interface AmbientPaperShaderProps {
  dark: boolean;
  reducedMotion: boolean;
}

const REFERENCE_COLORS = [
  "#e98644",
  "#ef9652",
  "#f3a462",
  "#f5b375",
  "#f7c58d",
  "#f9d69f",
  "#fde9bf",
];

const DARK_COLORS = [
  "#2a1d17",
  "#382419",
  "#2d2420",
  "#1e2536",
  "#272226",
  "#3b2a1e",
  "#191e2b",
];

const SHADER_CONTAINER_STYLE: CSSProperties = {
  width: "100%",
  height: "100%",
  display: "block",
};

const TARGET_WAVE_SPEED = 4;

function detectWebGL2(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (!window.WebGL2RenderingContext) return false;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class ShaderErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

type PaperMountHost = HTMLElement & {
  paperShaderMount?: {
    isInViewport: boolean;
    speed: number;
    setSpeed: (s: number) => void;
    updateCurrentSpeed: () => void;
  };
};

export const AmbientPaperShader = memo(function AmbientPaperShader({
  dark,
  reducedMotion,
}: AmbientPaperShaderProps) {
  const [hasWebGL] = useState<boolean>(() => detectWebGL2());
  const layerRef = useRef<HTMLDivElement | null>(null);
  const systemPrefersReducedMotion = useReducedMotion();
  const shouldAnimate = !reducedMotion && !systemPrefersReducedMotion;

  useEffect(() => {
    if (!hasWebGL || !shouldAnimate) return;
    const setWaveSpeed = (speed: number) => {
      const host = layerRef.current?.querySelector("[data-paper-shader]") as PaperMountHost | null;
      const mount = host?.paperShaderMount;
      if (!mount) return;
      mount.isInViewport = speed > 0;
      mount.setSpeed(speed);
      mount.updateCurrentSpeed();
    };
    let revealOpen = false;
    const ensureRunning = () => {
      if (document.visibilityState === "visible" && !revealOpen) setWaveSpeed(TARGET_WAVE_SPEED);
    };
    const t1 = window.setTimeout(ensureRunning, 120);
    const t2 = window.setTimeout(ensureRunning, 600);
    const onVisibility = () => {
      setWaveSpeed(document.visibilityState === "visible" && !revealOpen ? TARGET_WAVE_SPEED : 0);
    };
    const onRevealState = (event: Event) => {
      revealOpen = Boolean((event as CustomEvent<{ open?: boolean }>).detail?.open);
      setWaveSpeed(!revealOpen && document.visibilityState === "visible" ? TARGET_WAVE_SPEED : 0);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("studysprint:reveal-state", onRevealState);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("studysprint:reveal-state", onRevealState);
    };
  }, [hasWebGL, shouldAnimate, dark]);

  const fallbackLayer = (
    <div
      className={`ss-shader-layer ss-shader-fallback ${shouldAnimate ? "ss-shader-fallback-animated" : ""}`}
      aria-hidden="true"
    />
  );

  if (!hasWebGL) {
    return fallbackLayer;
  }

  return (
    <ShaderErrorBoundary fallback={fallbackLayer}>
      <div ref={layerRef} className="ss-shader-layer" aria-hidden="true">
        <GrainGradient
          width="100%"
          height="100%"
          worldWidth={1280}
          worldHeight={720}
          fit="cover"
          scale={1.85}
          rotation={-16}
          colors={dark ? DARK_COLORS : REFERENCE_COLORS}
          colorBack={dark ? "#151923" : "#e9b477"}
          speed={shouldAnimate ? TARGET_WAVE_SPEED : 0}
          shape="wave"
          softness={0.14}
          intensity={1}
          noise={0}
          minPixelRatio={1}
          maxPixelCount={1280 * 720}
          style={SHADER_CONTAINER_STYLE}
        />
      </div>
    </ShaderErrorBoundary>
  );
});
