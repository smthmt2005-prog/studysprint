import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown } from "@/components/AppleIcons";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { GlassCoat } from "@/components/GlassCoat";
import { APPLE_EASE_GENTLE, APPLE_EASE_SILK } from "@/components/MotionPrimitives";

export type GlassSelectDotTone = "red" | "gray" | "muted";

export interface GlassSelectOption {
  value: string;
  label: string;
  /** Optional minimalist status dot strictly using the white/gray/red palette. */
  dot?: GlassSelectDotTone;
  /** Render a subtle thin hairline separator immediately after this item. */
  dividerAfter?: boolean;
  disabled?: boolean;
}

interface GlassSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<string | GlassSelectOption>;
  ariaLabel?: string;
  placeholder?: string;
  compact?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  /** Optional minimum popover width (px). Defaults to matching the trigger width. */
  minMenuWidth?: number;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "bottom" | "top";
}

const VIEWPORT_MARGIN = 10;
const MENU_GAP = 6;
const MAX_MENU_HEIGHT = 288;

export function GlassSelect({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = "Select an option",
  compact = false,
  invalid = false,
  disabled = false,
  className = "",
  id,
  minMenuWidth,
}: GlassSelectProps) {
  const prefersReducedMotion = useReducedMotion();
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const typeaheadRef = useRef<{ query: string; timer: number | null }>({
    query: "",
    timer: null,
  });

  const normalized = useMemo<GlassSelectOption[]>(
    () =>
      options.map((opt) =>
        typeof opt === "string" ? { value: opt, label: opt } : opt,
      ),
    [options],
  );

  const selectedIndex = useMemo(
    () => normalized.findIndex((opt) => opt.value === value),
    [normalized, value],
  );
  const selectedOption = selectedIndex >= 0 ? normalized[selectedIndex] : undefined;

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(() =>
    Math.max(0, selectedIndex),
  );
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const findNextEnabled = useCallback(
    (start: number, delta: 1 | -1): number => {
      const len = normalized.length;
      if (len === 0) return -1;
      for (let step = 0; step < len; step++) {
        const idx = (start + delta * step + len) % len;
        if (!normalized[idx].disabled) return idx;
      }
      return -1;
    },
    [normalized],
  );

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Close automatically if the trigger was scrolled completely out of the viewport.
    if (rect.bottom < 0 || rect.top > vh || rect.width === 0 || rect.height === 0) {
      setOpen(false);
      return;
    }

    const desiredWidth = Math.max(rect.width, minMenuWidth ?? (compact ? 168 : rect.width));
    const width = Math.min(desiredWidth, vw - VIEWPORT_MARGIN * 2);

    let left = rect.left;
    if (compact && rect.right - width >= VIEWPORT_MARGIN && rect.left + width > vw - VIEWPORT_MARGIN) {
      left = rect.right - width;
    }
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - width - VIEWPORT_MARGIN));

    const spaceBelow = vh - rect.bottom - MENU_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_MARGIN;
    const estimatedHeight = Math.min(MAX_MENU_HEIGHT, normalized.length * 38 + 14);
    const shouldFlipUp = spaceBelow < Math.min(estimatedHeight, 190) && spaceAbove > spaceBelow;

    if (shouldFlipUp) {
      setCoords({
        bottom: vh - rect.top + MENU_GAP,
        left,
        width,
        maxHeight: Math.max(120, Math.min(MAX_MENU_HEIGHT, spaceAbove)),
        placement: "top",
      });
    } else {
      setCoords({
        top: rect.bottom + MENU_GAP,
        left,
        width,
        maxHeight: Math.max(120, Math.min(MAX_MENU_HEIGHT, spaceBelow)),
        placement: "bottom",
      });
    }
  }, [compact, minMenuWidth, normalized.length]);

  const openMenu = useCallback(
    (initialIndex?: number) => {
      if (disabled || normalized.length === 0) return;
      const target =
        initialIndex !== undefined
          ? initialIndex
          : selectedIndex >= 0 && !normalized[selectedIndex]?.disabled
            ? selectedIndex
            : findNextEnabled(0, 1);
      setHighlightedIndex(target);
      updatePosition();
      setOpen(true);
    },
    [disabled, findNextEnabled, normalized, selectedIndex, updatePosition],
  );

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const commitIndex = useCallback(
    (idx: number) => {
      const opt = normalized[idx];
      if (!opt || opt.disabled) return;
      if (opt.value !== value) {
        onChange(opt.value);
      }
      closeMenu(true);
    },
    [closeMenu, normalized, onChange, value],
  );

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  // Keep the highlighted option visible when navigating via keyboard or opening a long list.
  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    const node = optionRefs.current[highlightedIndex];
    if (node) {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [open, highlightedIndex]);

  // Outside click, Escape (capture phase so parent modals stay open), resize, and ancestor scroll.
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      const parentLabel = triggerRef.current?.closest("label");
      if (parentLabel && parentLabel.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeMenu(true);
      } else if (e.key === "Tab") {
        setOpen(false);
      }
    };

    let repositionRaf: number | null = null;
    const scheduleReposition = () => {
      if (repositionRaf !== null) return;
      repositionRaf = window.requestAnimationFrame(() => {
        repositionRaf = null;
        updatePosition();
      });
    };

    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      scheduleReposition();
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDownCapture, true);
    window.addEventListener("resize", scheduleReposition, { passive: true });
    window.addEventListener("scroll", handleScroll, { capture: true, passive: true });

    return () => {
      if (repositionRaf !== null) window.cancelAnimationFrame(repositionRaf);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDownCapture, true);
      window.removeEventListener("resize", scheduleReposition);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open, closeMenu, updatePosition]);

  useEffect(() => {
    const state = typeaheadRef.current;
    return () => {
      if (state.timer !== null) window.clearTimeout(state.timer);
    };
  }, []);

  const handleTypeahead = useCallback(
    (char: string) => {
      const state = typeaheadRef.current;
      if (state.timer !== null) window.clearTimeout(state.timer);
      state.query = `${state.query}${char.toLowerCase()}`;
      state.timer = window.setTimeout(() => {
        state.query = "";
        state.timer = null;
      }, 500);

      const start = open ? Math.max(0, highlightedIndex) : 0;
      const len = normalized.length;
      for (let step = 0; step < len; step++) {
        const idx = (start + step) % len;
        const opt = normalized[idx];
        if (!opt.disabled && opt.label.toLowerCase().startsWith(state.query)) {
          if (open) {
            setHighlightedIndex(idx);
          } else {
            onChange(opt.value);
          }
          return;
        }
      }
    },
    [highlightedIndex, normalized, onChange, open],
  );

  const handleTriggerKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        if (!open) {
          openMenu(selectedIndex >= 0 ? findNextEnabled(selectedIndex, 1) : findNextEnabled(0, 1));
        } else {
          setHighlightedIndex((prev) => findNextEnabled(prev + 1, 1));
        }
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        if (!open) {
          openMenu(
            selectedIndex >= 0
              ? findNextEnabled(selectedIndex, -1)
              : findNextEnabled(normalized.length - 1, -1),
          );
        } else {
          setHighlightedIndex((prev) => findNextEnabled(prev - 1, -1));
        }
        break;
      }
      case "Home": {
        if (!open) return;
        e.preventDefault();
        setHighlightedIndex(findNextEnabled(0, 1));
        break;
      }
      case "End": {
        if (!open) return;
        e.preventDefault();
        setHighlightedIndex(findNextEnabled(normalized.length - 1, -1));
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        if (open) {
          commitIndex(highlightedIndex);
        } else {
          openMenu();
        }
        break;
      }
      default: {
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          handleTypeahead(e.key);
        }
      }
    }
  };

  const portalRoot =
    typeof document !== "undefined"
      ? (document.querySelector(".ss-app") ?? document.body)
      : null;

  const menuStyle: CSSProperties | undefined = coords
    ? {
        position: "fixed",
        left: `${coords.left}px`,
        width: `${coords.width}px`,
        ...(coords.placement === "bottom"
          ? { top: `${coords.top}px` }
          : { bottom: `${coords.bottom}px` }),
        transformOrigin: coords.placement === "bottom" ? "top center" : "bottom center",
      }
    : undefined;

  const activeDescendant =
    open && highlightedIndex >= 0 ? `${listId}-opt-${highlightedIndex}` : undefined;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={activeDescendant}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={`wp-select wp-glass-select-trigger ${compact ? "wp-glass-select-trigger--compact" : ""} ${open ? "is-open" : ""} ${invalid ? "is-invalid" : ""} ${className}`.trim()}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="wp-glass-select-value">
          {selectedOption?.dot && (
            <span
              className={`wp-dropdown-dot wp-dropdown-dot--${selectedOption.dot}`}
              aria-hidden="true"
            />
          )}
          <span className={`wp-glass-select-text ${!selectedOption ? "is-placeholder" : ""}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={compact ? 14 : 15}
          strokeWidth={2}
          className="wp-glass-select-chevron"
          aria-hidden="true"
        />
      </button>

      {portalRoot &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={menuRef}
                className="wp-liquid-overlay ss-coat-host wp-dropdown-menu"
                data-glass-profile="overlay"
                data-placement={coords.placement}
                style={menuStyle}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 1.035,
                        y: coords.placement === "bottom" ? -4 : 4,
                        filter: "blur(10px)",
                      }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1, transition: { duration: 0.12 } }
                    : {
                        opacity: 1,
                        scale: 1,
                        y: 0,
                        filter: "blur(0px)",
                        transition: { duration: 0.28, ease: APPLE_EASE_SILK },
                      }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0, transition: { duration: 0.12 } }
                    : {
                        opacity: 0,
                        scale: 0.97,
                        y: coords.placement === "bottom" ? -4 : 4,
                        filter: "blur(6px)",
                        transition: { duration: 0.2, ease: APPLE_EASE_GENTLE },
                      }
                }
                onAnimationComplete={() => {
                  if (menuRef.current) {
                    menuRef.current.style.filter = "";
                  }
                }}
              >
                <GlassCoat variant="overlay" />
                <div
                  ref={listRef}
                  id={listId}
                  role="listbox"
                  aria-label={ariaLabel}
                  className="wp-dropdown-list"
                  style={{ maxHeight: `${coords.maxHeight}px` }}
                >
                  {normalized.map((opt, idx) => {
                    const isSelected = opt.value === value;
                    const isHighlighted = idx === highlightedIndex;
                    return (
                      <div key={opt.value} className="wp-dropdown-item-wrap">
                        <button
                          ref={(node) => {
                            optionRefs.current[idx] = node;
                          }}
                          id={`${listId}-opt-${idx}`}
                          type="button"
                          role="option"
                          tabIndex={-1}
                          aria-selected={isSelected}
                          aria-disabled={opt.disabled || undefined}
                          disabled={opt.disabled}
                          data-highlighted={isHighlighted ? "true" : undefined}
                          className={`wp-dropdown-option ${isSelected ? "is-selected" : ""}`}
                          onMouseDown={(e) => {
                            // Keep focus anchored on the combobox trigger without blocking scrollbar drag.
                            e.preventDefault();
                          }}
                          onMouseEnter={() => {
                            if (!opt.disabled) setHighlightedIndex(idx);
                          }}
                          onClick={() => commitIndex(idx)}
                        >
                          <span className="wp-dropdown-option-main">
                            {opt.dot && (
                              <span
                                className={`wp-dropdown-dot wp-dropdown-dot--${opt.dot}`}
                                aria-hidden="true"
                              />
                            )}
                            <span className="wp-dropdown-option-label">{opt.label}</span>
                          </span>
                          <span className="wp-dropdown-check" aria-hidden="true">
                            {isSelected && <Check size={14} strokeWidth={2.5} />}
                          </span>
                        </button>
                        {opt.dividerAfter && idx < normalized.length - 1 && (
                          <div className="wp-dropdown-divider" role="separator" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          portalRoot,
        )}
    </>
  );
}
