import React, { useId } from "react";
import type { IconProps } from "@/types/ui";

interface TextInputProps {
  id?: string;
  "aria-label"?: string;
  /** Whether or not the text input has multiple lines. */
  multiline?: boolean;
  /** The type of text the input stores. */
  type?: "text" | "email" | "password" | "tel" | "search" | "date";
  /** The name of the data this text input represents for forms. */
  name: string;
  /** The label text next to the input. */
  label?: string;
  /** The placeholder text in the text input when it is empty. */
  placeholder?: string;
  /** Whether or not the text input is required for form submission. */
  required?: boolean;
  /** Whether or not the text input is disabled. */
  disabled?: boolean;
  /** Additional class names to apply styles to the text input. Use Tailwind utility classes. */
  className?: string;
  /** Additional classes for the input or textarea, rather than its wrapper. */
  inputClassName?: string;
  /** Additional CSS styles to apply to the text input. */
  style?: React.CSSProperties;
  /** Optional icon configuration to render inside the input. */
  iconProps?: IconProps;
  /** The current value of the text input for controlled components. */
  value?: string;
  /** The default value of the text input for uncontrolled components. */
  defaultValue?: string;
  /** Function that is called when the value of the text input changes. */
  onChange?: (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
}

export default function TextInput({
  id,
  "aria-label": ariaLabel,
  type = "text",
  name,
  label,
  multiline = false,
  placeholder = "Enter text here",
  required = false,
  disabled = false,
  style,
  className,
  inputClassName,
  iconProps,
  value,
  defaultValue,
  onChange,
}: TextInputProps) {
  const generatedId = useId();
  const inputProps = {
    id: id ?? generatedId,
    "aria-label": ariaLabel,
    name,
    required,
    disabled,
    placeholder,
    value,
    defaultValue: value === undefined ? defaultValue : undefined,
    onChange,
    className: `w-full rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-2 py-3 disabled:cursor-not-allowed disabled:border-grey-off-state disabled:text-grey-off-state disabled:opacity-85 focus:placeholder:text-transparent focus-visible:outline-brand-text ${iconProps ? (iconProps.position === "right" ? "pr-10" : "pl-10") : ""} ${inputClassName ?? ""}`,
  };

  return (
    <div
      className={`flex flex-col gap-[0.8rem] font-paragraph text-mobile-paragraph-2 desktop:text-desktop-paragraph-2 ${className ?? ""}`}
      style={style}
    >
      {(label !== undefined || required) && (
        <label
          htmlFor={inputProps.id}
          className="inline-flex font-paragraph text-mobile-paragraph-1 desktop:text-desktop-paragraph-1"
        >
          {label}
          &nbsp;
          {required && <span className="text-status-red-text">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {multiline ? (
          <textarea rows={4} {...inputProps} />
        ) : (
          <input type={type} {...inputProps} />
        )}
        {iconProps && (
          <div
            className={`absolute inline-flex h-full items-center justify-center text-grey-stroke-strong ${
              iconProps.position === "right"
                ? "right-[0.6rem]"
                : "left-[0.6rem]"
            } ${
              iconProps.onClick
                ? "cursor-pointer hover:text-brand-stroke-strong"
                : "pointer-events-none"
            }`}
            onClick={iconProps.onClick}
          >
            {iconProps.icon}
          </div>
        )}
      </div>
    </div>
  );
}
