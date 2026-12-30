import React, { ComponentProps } from "react";
import { RadioGroup } from "radix-ui";

interface BogRadioGroupProps extends ComponentProps<typeof RadioGroup.Root> {
  /** The content that appears inside the radio group. */
  children: React.ReactNode;
  /** Additional class names to apply styles to the radio group. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the radio group. */
  style?: React.CSSProperties;
}

export default function BogRadioGroup({
  children,
  ...props
}: BogRadioGroupProps) {
  return (
    <RadioGroup.Root
      {...props}
      className={`flex flex-col gap-1 ${props.className || ""}`}
    >
      {children}
    </RadioGroup.Root>
  );
}
