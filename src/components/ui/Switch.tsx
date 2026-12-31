import { switchSizes } from "@/styles/ui";
import * as RadixSwitch from "@radix-ui/react-switch";
import React from "react";

interface SwitchProps extends React.ComponentPropsWithoutRef<
  typeof RadixSwitch.Root
> {
  /** The label text next to the switch. */
  label?: string;
  /** The size of the switch. */
  size?: "small" | "medium" | "large" | "responsive";
  /** Additional class names to apply styles to the switch. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the switch. */
  style?: React.CSSProperties;
  /** Whether the switch is disabled or not */
  disabled?: boolean;
}

const Switch: React.FC<SwitchProps> = ({
  label,
  size = "responsive",
  className,
  style,
  id,
  ...props
}) => {
  const classes = switchSizes[size];

  const generatedId = React.useId();
  const controlId = id ?? generatedId;

  return (
    <div
      className={`inline-flex items-center gap-[1.2rem] font-paragraph text-grey-text-strong has-disabled:cursor-not-allowed has-[button:disabled[data-state=unchecked]]:text-grey-off-state ${className ?? ""}`}
      style={style}
    >
      <RadixSwitch.Root
        id={controlId}
        className={`inline-flex cursor-pointer items-center rounded-full bg-grey-off-state transition-colors duration-200 ease-in-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text disabled:pointer-events-none disabled:bg-grey-fill-weak data-[state=checked]:bg-brand-text disabled:data-[state=checked]:bg-brand-stroke-weak ${classes.track ?? ""}`}
        {...props}
      >
        <RadixSwitch.Thumb
          className={`block rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out data-[state=checked]:translate-x-full ${classes.thumb ?? ""}`}
        />
      </RadixSwitch.Root>
      {label && (
        <label
          htmlFor={controlId}
          className="text-mobile-paragraph-1 desktop:text-desktop-paragraph-1"
        >
          {label}
        </label>
      )}
    </div>
  );
};

export default Switch;
