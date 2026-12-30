import React, { ComponentProps } from "react";
import { RadioGroup as RadixRadioGroup } from "radix-ui";

interface RadioGroupProps extends ComponentProps<typeof RadixRadioGroup.Root> {
  /** The content that appears inside the radio group. */
  children: React.ReactNode;
  /** Additional class names to apply styles to the radio group. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the radio group. */
  style?: React.CSSProperties;
}

export default function RadioGroup({ children, ...props }: RadioGroupProps) {
  return (
    <RadixRadioGroup.Root
      {...props}
      className={`flex flex-col gap-1 ${props.className || ""}`}
    >
      {children}
    </RadixRadioGroup.Root>
  );
}
