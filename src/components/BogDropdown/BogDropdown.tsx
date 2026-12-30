import { ICON_SIZES } from "@/utils/iconSizes";
import {
  CaretDownIcon,
  CaretUpIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import React, { useState, useRef } from "react";
import { DropdownMenu } from "radix-ui";

import BogCheckbox from "@/components/BogCheckbox/BogCheckbox";
import BogRadioItem from "@/components/BogRadioItem/BogRadioItem";
import BogRadioGroup from "@/components/BogRadioGroup/BogRadioGroup";
import { CheckedState } from "@radix-ui/react-checkbox";

interface BogDropdownProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * The type of dropdown. Values are "normal", "checkbox", "radio", or "search".
   * Normal dropdowns allow for single selection from a list of options.
   * Checkbox dropdowns allow for multiple selections from a list of options.
   * Radio dropdowns allow for single selection from a list of options, but only one item can be selected at a time.
   * Search dropdowns allow for filtering options based on user input.
   */
  type?: "normal" | "checkbox" | "radio" | "search";
  /** The options to choose from in the dropdown. */
  options: string[];
  /** Display normal dropdown options while keeping their values as stable IDs. */
  renderOption?: (value: string) => React.ReactNode;
  /** The name of the data this dropdown represents for forms. */
  name: string;
  /** Label text to be placed beside the dropdown. */
  label?: string;
  /** The placeholder text to be displayed when the dropdown is empty. */
  placeholder?: string;
  /** Whether or not the text input is required for form submission. */
  required?: boolean;
  /** Whether the dropdown is disabled or not. */
  disabled?: boolean;
  /** Function that is called when the selection is changed. */
  onSelectionChange?: (selection: string | string[]) => void;
  /** Additional class names to apply styles to the dropdown. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the dropdown. */
  style?: React.CSSProperties;
  /** The current value of the dropdown for controlled components. */
  value?: string | string[];
  /** The default value of the dropdown for uncontrolled components. */
  defaultValue?: string | string[];
}

export default function BogDropdown({
  type = "normal",
  options,
  renderOption,
  "aria-label": ariaLabel,
  name,
  label,
  placeholder = "Placeholder",
  required = false,
  disabled = false,
  onSelectionChange,
  style,
  className,
  value,
  defaultValue,
}: BogDropdownProps) {
  const isCheckbox = type === "checkbox";
  const isControlled = value !== undefined;

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [internalSelected, setInternalSelected] = useState<string | string[]>(
    defaultValue !== undefined ? defaultValue : isCheckbox ? [] : "",
  );

  // Use controlled value if provided, otherwise use internal state
  const selected = isControlled
    ? (value as string | string[])
    : internalSelected;
  const setSelected = (newValue: string | string[]) => {
    if (!isControlled) {
      setInternalSelected(newValue);
    }
  };

  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<string>("");

  const openInput = () => {
    if (inputRef.current) {
      inputRef.current.focus();
      setIsOpen(true);
    }
  };

  const handleSelect = (
    e: Event | React.FormEvent<HTMLButtonElement> | CheckedState | string,
    value: string,
  ) => {
    let newSelected = selected;
    if (type === "checkbox") {
      const checked = e as CheckedState;
      if (Array.isArray(selected)) {
        if (checked === true) {
          if (!selected.includes(value)) {
            newSelected = [...selected, value];
          }
          setSelected(newSelected);
        } else if (checked === false) {
          newSelected = selected.filter((item) => item !== value);
          setSelected(newSelected);
        }
      } else {
        newSelected = value;
        setSelected(newSelected);
      }
    } else {
      newSelected = value;
      setSelected(newSelected);
    }
    if (onSelectionChange) {
      onSelectionChange(newSelected);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (type === "checkbox") {
      setSelected([]);
      if (onSelectionChange) {
        onSelectionChange([]);
      }
    } else {
      setSelected("");
      if (onSelectionChange) {
        onSelectionChange("");
      }
    }
    if (type === "search") {
      setFilter("");
    }
  };

  const hasValues = () => {
    if (Array.isArray(selected)) {
      return selected.length > 0;
    }
    return selected != "";
  };

  const renderItems = (): React.ReactElement[] => {
    if (type === "search") {
      return options
        .filter((option) => option.includes(filter))
        .map((option) => (
          <DropdownMenu.Item
            onSelect={(e) => handleSelect(e, option)}
            className={styles.dropdownItem}
            key={option}
          >
            {option}
          </DropdownMenu.Item>
        ));
    } else if (type === "checkbox") {
      return options.map((option) => (
        <DropdownMenu.Item
          onSelect={(e) => {
            e.preventDefault();
            const isChecked = Array.isArray(selected)
              ? !selected.includes(option)
              : true;
            // Defer out of Radix UI's internal flushSync (React 19 compat)
            Promise.resolve().then(() => handleSelect(isChecked, option));
          }}
          className={styles.dropdownItem}
          key={option}
        >
          <BogCheckbox
            name={option}
            label={option}
            checked={Array.isArray(selected) && selected.includes(option)}
          />
        </DropdownMenu.Item>
      ));
    } else if (type === "radio") {
      return options.map((option) => (
        <DropdownMenu.Item
          onSelect={(e) => handleSelect(e, option)}
          className={styles.dropdownItem}
          key={option}
        >
          <BogRadioItem
            key={option}
            value={option}
            label={option}
            checked={selected === option}
          />
        </DropdownMenu.Item>
      ));
    } else {
      return options.map((option) => (
        <DropdownMenu.Item
          onSelect={(e) => handleSelect(e, option)}
          className={styles.dropdownItem}
          key={option}
        >
          {renderOption ? renderOption(option) : option}
        </DropdownMenu.Item>
      ));
    }
  };

  return (
    <div
      className={`flex min-w-[35%] flex-col gap-1 font-paragraph text-mobile-paragraph-2 desktop:text-desktop-paragraph-2 ${className ?? ""}`}
      style={style}
    >
      {(label || required) && (
        <label className="text-grey-text-strong">
          <span className="inline-flex">
            {label}
            &nbsp;
            {required && <span className="text-status-red-text">*</span>}
          </span>
        </label>
      )}
      <DropdownMenu.Root modal={false} open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenu.Trigger
          ref={triggerRef}
          aria-label={ariaLabel}
          className={`group flex size-full min-w-0 items-center justify-between gap-[0.8rem] rounded-sm border border-grey-stroke-weak bg-solid-bg-sunken px-2 text-grey-stroke-strong focus-visible:outline-brand-text enabled:cursor-pointer enabled:hover:border-brand-stroke-strong disabled:cursor-not-allowed disabled:text-grey-off-state disabled:hover:border-grey-off-state data-[state=open]:border-brand-stroke-strong ${type !== "search" ? "py-3" : ""}`}
          data-disabled={disabled}
          disabled={disabled}
          onClick={() => openInput()}
        >
          {type === "search" ? (
            <>
              <input
                type="text"
                ref={inputRef}
                value={filter}
                name={name}
                placeholder={
                  selected.length > 0
                    ? Array.isArray(selected)
                      ? selected.join(", ")
                      : selected
                    : placeholder
                }
                className="size-full min-w-0 px-0 py-3 text-grey-stroke-strong [outline:0] placeholder:text-grey-stroke-strong"
                onKeyDown={(e) => e.stopPropagation()}
                onChange={(e) => {
                  setFilter(e.target.value);
                }}
              />
              <div className="flex shrink-0 flex-row gap-2">
                {hasValues() && (
                  <span onClick={handleClear} role="button">
                    <XIcon size={ICON_SIZES.control} aria-hidden="true" />
                  </span>
                )}
                <MagnifyingGlassIcon
                  size={ICON_SIZES.inline}
                  className={styles.icon}
                  aria-hidden="true"
                />
              </div>
            </>
          ) : (
            <>
              <span className="min-w-0 truncate">
                {selected.length > 0
                  ? Array.isArray(selected)
                    ? selected.join(", ")
                    : renderOption && type === "normal"
                      ? renderOption(selected)
                      : selected
                  : placeholder}
              </span>
              <div className="flex shrink-0 flex-row gap-2">
                {hasValues() && (
                  <span
                    onClick={handleClear}
                    role="button"
                    aria-label="Clear selection"
                  >
                    <XIcon size={ICON_SIZES.control} aria-hidden="true" />
                  </span>
                )}
                {isOpen ? (
                  <CaretUpIcon
                    size={ICON_SIZES.control}
                    className={styles.icon}
                    aria-hidden="true"
                  />
                ) : (
                  <CaretDownIcon
                    size={ICON_SIZES.control}
                    className={styles.icon}
                    aria-hidden="true"
                  />
                )}
              </div>
            </>
          )}
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={4}
            className="z-1001 flex max-h-[min(28rem,var(--radix-dropdown-menu-content-available-height,calc(100dvh-4rem)))]
              w-(--radix-dropdown-menu-trigger-width) max-w-(--radix-dropdown-menu-content-available-width) flex-col
              overflow-x-hidden overflow-y-auto overscroll-contain rounded-sm border border-grey-stroke-weak bg-solid-bg-sunken
              p-1 font-paragraph text-mobile-paragraph-2 transition-none desktop:text-desktop-paragraph-2"
            collisionPadding={16}
          >
            {type === "radio" ? (
              <BogRadioGroup
                value={Array.isArray(selected) ? selected.join(", ") : selected}
                onValueChange={(e) => handleSelect(e, e)}
              >
                {renderItems()}
              </BogRadioGroup>
            ) : (
              <>{renderItems()}</>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}

const styles = {
  icon: "text-grey-stroke-strong group-disabled:text-grey-off-state",
  dropdownItem:
    "shrink-0 flex gap-2 py-3 px-2 cursor-pointer wrap-anywhere min-w-0 hover:bg-brand-fill data-highlighted:bg-brand-fill data-highlighted:outline-none",
};
