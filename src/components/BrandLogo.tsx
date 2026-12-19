import { memo, useState } from "react";
import { LOGO_WORDMARK_SRC } from "@/utils/constants";

/**
 * Displays the StudySprint horizontal text logo with its surrounding transparent
 * vertical padding trimmed cleanly via CSS so it sits centered on the thick
 * liquid glass slab without distorting its aspect ratio.
 */
export const BrandLogo = memo(function BrandLogo({ className = "wp-sidebar-logo" }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className={`ss-brand-logo-crop ${className}`}>
      {!failed ? (
        <img
          src={LOGO_WORDMARK_SRC}
          alt="StudySprint"
          width={8404}
          height={2992}
          className="ss-brand-logo-img"
          decoding="async"
          fetchPriority="high"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <svg
          viewBox="0 0 320 62"
          className="ss-brand-logo-fallback"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="StudySprint"
        >
          <text
            x="160"
            y="43"
            textAnchor="middle"
            fontFamily="var(--wp-font-display)"
            fontWeight="800"
            fontSize="38"
            letterSpacing="-0.03em"
          >
            <tspan fill="#1f1b18">study </tspan>
            <tspan fill="#f5b800">sprint</tspan>
          </text>
        </svg>
      )}
    </span>
  );
});
