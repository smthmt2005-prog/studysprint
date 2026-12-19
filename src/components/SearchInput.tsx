import { Search, X } from "@/components/AppleIcons";
import { forwardRef, type InputHTMLAttributes } from "react";

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  variant?: "topbar" | "page";
  shortcutHint?: string;
  onClear?: () => void;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      variant = "page",
      shortcutHint,
      onClear,
      value,
      className = "",
      autoComplete = "off",
      ...props
    },
    ref,
  ) => {
    const isTopbar = variant === "topbar";
    const hasValue = typeof value === "string" ? value.length > 0 : Boolean(value);

    return (
      <span
        className={`wp-search-shell ${isTopbar ? "wp-search-shell--topbar" : "wp-search-shell--page"} ${hasValue ? "has-value" : ""} ${className}`.trim()}
      >
        <Search size={isTopbar ? 14 : 15} className="wp-search-icon" aria-hidden="true" />
        <input
          ref={ref}
          type="search"
          autoComplete={autoComplete}
          value={value}
          className="wp-uiverse-search wp-search-input"
          {...props}
        />
        {hasValue && onClear ? (
          <button
            type="button"
            className="wp-search-clear"
            onClick={onClear}
            aria-label="Clear search"
          >
            <X size={12} />
          </button>
        ) : (
          shortcutHint && (
            <kbd className="wp-search-kbd" aria-hidden="true">
              {shortcutHint}
            </kbd>
          )
        )}
      </span>
    );
  },
);

SearchInput.displayName = "SearchInput";
