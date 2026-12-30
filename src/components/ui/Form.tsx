import { Form as RadixForm } from "radix-ui";

import Button from "@/components/ui/Button";
import type { FormEventHandler } from "react";
import React from "react";

interface FormProps extends React.ComponentProps<typeof RadixForm.Root> {
  /** Function that gets called when the submit button is clicked. */
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** Text within the submit button. */
  submitLabel?: string;
  /** The content within the form. Place your form inputs in here. */
  children: React.ReactNode;
  /** Additional class names to apply styles to the form. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the form. */
  style?: React.CSSProperties;
}

export default function Form({
  onSubmit,
  submitLabel,
  style,
  className,
  children,
}: FormProps) {
  return (
    <RadixForm.Root
      onSubmit={onSubmit}
      className={`${className} flex flex-col gap-y-4 p-4`}
      style={style}
    >
      {children}
      <RadixForm.Submit asChild>
        <Button type="submit">{submitLabel || "Submit"}</Button>
      </RadixForm.Submit>
    </RadixForm.Root>
  );
}
