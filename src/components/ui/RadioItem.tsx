import { RadioGroup as RadixRadioGroup } from "radix-ui";
import React, { useId } from "react";

interface RadioItemProps extends React.ComponentProps<
  typeof RadixRadioGroup.Item
> {
  /** The label text next to the radio button. */
  label: string;
  /** The value that will be stored in a form. */
  value: string;
  /** Whether the radio item is disabled or not. */
  disabled?: boolean;
  /** Additional class names to apply styles to the radio item. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the radio item. */
  style?: React.CSSProperties;
}

export default function RadioItem({
  label,
  value,
  disabled = false,
  className,
  style,
  id,
  ...props
}: RadioItemProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;

  return (
    <div
      style={style}
      className={`flex items-center gap-[0.8rem] font-paragraph ${disabled ? "cursor-not-allowed" : ""} ${className ?? ""}`}
    >
      <RadixRadioGroup.Item
        {...props}
        className="group relative size-8 shrink-0 rounded-full border border-grey-stroke-weak bg-white
          enabled:hover:border-brand-stroke-strong disabled:cursor-not-allowed
          disabled:border-grey-fill-weak disabled:bg-grey-fill-weaker enabled:data-[state=checked]:border-brand-stroke-strong"
        value={value}
        disabled={disabled}
        id={controlId}
      >
        <RadixRadioGroup.Indicator className="absolute inset-0 grid place-items-center after:size-4 after:rounded-full after:bg-brand-text group-disabled:after:bg-grey-fill-weak" />
      </RadixRadioGroup.Item>
      <label
        htmlFor={controlId}
        className={`text-desktop-paragraph-2 ${
          disabled
            ? "cursor-not-allowed text-grey-off-state"
            : "text-grey-text-strong"
        }`}
      >
        {label}
      </label>
    </div>
  );
}
