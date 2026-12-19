/*
 * From Uiverse.io by Praashoo7 - https://uiverse.io/Praashoo7/tame-sloth-39
 * MIT License, Copyright (c) Praashoo7 (Prashant)
 */

import { forwardRef, type InputHTMLAttributes } from "react";

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  variant?: "topbar" | "page";
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  ({ variant = "page", className = "", autoComplete = "off", ...props }, ref) => {
    const variantClass =
      variant === "topbar" ? "wp-uiverse-search--topbar" : "wp-uiverse-search--page";

    return (
      <input
        ref={ref}
        type="text"
        autoComplete={autoComplete}
        className={`wp-uiverse-search ${variantClass} ${className}`.trim()}
        {...props}
      />
    );
  },
);

SearchInput.displayName = "SearchInput";
