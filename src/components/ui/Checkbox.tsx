import { ICON_SIZES } from "@/styles/iconSizes";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import React from "react";
import * as RadixCheckbox from "@radix-ui/react-checkbox";

interface CheckboxProps extends React.ComponentProps<
  typeof RadixCheckbox.Root
> {
  /** The label text that appears to the right of the checkbox. */
  label?: string;
  /** Whether the checkbox is disabled or not. */
  disabled?: boolean;
  /** Whether the checkbox is checked or not. Values are true, false, or "indeterminate" */
  checked?: boolean | "indeterminate";
  /** Whether it is required to check this checkbox to submit the form. */
  required?: boolean;
  /** The name of the data this checkbox represents for forms. */
  name: string;
  /** Additional class names to apply styles to the checkbox. Use Tailwind utility classes. */
  className?: string;
  /**
   * Additional CSS styles (applied to the wrapper). To change checkbox colors, pass CSS variables:
   * - --color-brand-text: checked/indeterminate background
   * - --color-brand-stroke-strong: border when hover or checked
   * - --checkbox-indicator-color: checkmark/minus icon color (default: white)
   */
  style?: React.CSSProperties;
}

const Checkbox = ({
  label = "",
  disabled = false,
  checked,
  required = false,
  name,
  style,
  className,
  id,
  ...props
}: CheckboxProps) => {
  const generatedId = React.useId();
  const controlId = id ?? generatedId;

  return (
    <div
      style={style}
      className={`flex items-center gap-[0.8rem] font-paragraph ${disabled || checked === "indeterminate" ? "cursor-not-allowed" : ""} ${className ?? ""}`}
    >
      <RadixCheckbox.Root
        id={controlId}
        className="box-content flex size-[16px] min-h-[1.6rem] min-w-[1.6rem] cursor-pointer appearance-none items-center justify-center
          rounded-[4px] border border-grey-off-state bg-white text-left enabled:not-data-[state=indeterminate]:hover:border-checkbox-border
          disabled:cursor-not-allowed disabled:border-grey-off-state!
          data-[state='checked']:border-checkbox-border
          data-[state='checked']:bg-checkbox-checked data-[state='indeterminate']:border-brand-stroke-strong data-[state='indeterminate']:bg-brand-text
          data-[state=indeterminate]:cursor-not-allowed"
        disabled={disabled}
        checked={checked}
        required={required}
        name={name}
        {...props}
      >
        <RadixCheckbox.Indicator className="flex items-center justify-center text-white">
          {checked === "indeterminate" ? (
            <XIcon
              size={ICON_SIZES.control}
              className="shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckIcon
              size={ICON_SIZES.inline}
              className="shrink-0"
              aria-hidden="true"
            />
          )}
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      {label && (
        <label
          htmlFor={controlId}
          className={`text-mobile-paragraph-2 select-none ${disabled ? "text-grey-off-state" : "text-grey-text-strong"} ${disabled || checked === "indeterminate" ? "cursor-not-allowed" : ""}`}
        >
          {label}
        </label>
      )}
    </div>
  );
};

export default Checkbox;
