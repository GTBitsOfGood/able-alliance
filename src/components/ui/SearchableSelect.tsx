"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import { StarIcon, XIcon } from "@phosphor-icons/react";
import React, { useState, useRef, useEffect, useCallback } from "react";

export type SearchableSelectOption = {
  value: string;
  label: string;
  favorite?: boolean;
};

function filterOptions(
  options: SearchableSelectOption[],
  query: string,
): SearchableSelectOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  const startsWith = options.filter((o) => o.label.toLowerCase().startsWith(q));
  const contains = options.filter(
    (o) =>
      !o.label.toLowerCase().startsWith(q) && o.label.toLowerCase().includes(q),
  );
  return [...startsWith, ...contains];
}

type SearchableSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  id?: string;
  "aria-label"?: string;
  required?: boolean;
  onFocusCapture?: (e: React.FocusEvent<HTMLInputElement>) => void;
};

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Search...",
  className,
  inputClassName,
  id,
  "aria-label": ariaLabel,
  required,
  onFocusCapture,
}: SearchableSelectProps) {
  const valueToLabel = useCallback(
    (v: string) => options.find((o) => o.value === v)?.label ?? "",
    [options],
  );

  const selectedLabel = valueToLabel(value);
  const [draft, setDraft] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered = filterOptions(options, draft);

  const commit = useCallback(
    (option: SearchableSelectOption) => {
      onChange(option.value);
      setDraft(option.label);
      setOpen(false);
    },
    [onChange],
  );

  const handleClear = () => {
    onChange("");
    setDraft("");
    setHighlighted(0);
  };

  const handleFocus = () => {
    setDraft("");
    setHighlighted(0);
    setOpen(true);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDraft(e.target.value);
    setHighlighted(0);
    setOpen(true);
  };

  const handleBlur = () => {
    setTimeout(() => {
      setOpen(false);
      setDraft(valueToLabel(value));
    }, 120);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        setOpen(true);
        return;
      }
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[highlighted]) commit(filtered[highlighted]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setDraft(valueToLabel(value));
    }
  };

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.children[highlighted] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [highlighted, open]);

  return (
    <div className={`relative flex items-center gap-2 ${className ?? ""}`}>
      <input
        id={id}
        aria-label={ariaLabel}
        type="text"
        autoComplete="off"
        placeholder={placeholder}
        value={open ? draft : selectedLabel}
        required={required}
        className={`box-border w-full min-w-0 flex-1 ${inputClassName ?? ""}`}
        onFocus={handleFocus}
        onFocusCapture={onFocusCapture}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
      />
      {value && (
        <button
          type="button"
          className="flex shrink-0 cursor-pointer items-center justify-center border-none bg-transparent p-0 text-grey-text-weak hover:text-grey-text-strong"
          aria-label={
            ariaLabel ? `Clear ${ariaLabel.toLowerCase()}` : "Clear selection"
          }
          // Keep focus where it is so the input's blur handler doesn't fire
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleClear}
        >
          <XIcon size={ICON_SIZES.control} aria-hidden="true" />
        </button>
      )}
      {open && filtered.length > 0 && (
        <ul
          ref={listRef}
          className="absolute top-[calc(100%+0.4rem)] left-0 z-200 m-0 max-h-80 min-w-full list-none overflow-x-hidden
            overflow-y-auto rounded-lg border border-grey-stroke-weak bg-solid-bg-base px-0
            py-[0.4rem] shadow-[0_0.4rem_1.2rem_rgba(0,0,0,0.12)]"
          role="listbox"
        >
          {filtered.map((option, i) => (
            <li
              key={option.value}
              role="option"
              aria-selected={i === highlighted}
              className={`cursor-pointer px-[1.4rem] py-[0.8rem] font-paragraph text-2xl wrap-anywhere whitespace-normal text-grey-text-strong ${i === highlighted ? "bg-grey-fill-weak" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                commit(option);
              }}
              onMouseEnter={() => setHighlighted(i)}
            >
              {option.favorite && (
                <StarIcon
                  aria-label="Favorite"
                  className="mr-2 inline-block align-middle text-favorite"
                  size={ICON_SIZES.inline}
                  weight="fill"
                />
              )}
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
