import { ICON_SIZES } from "@/utils/iconSizes";
import { XIcon } from "@phosphor-icons/react";
import React, { ReactElement, Dispatch, SetStateAction, useState } from "react";

import { Dialog } from "radix-ui";
import BogButton from "@/components/BogButton/BogButton";
import { useResponsive } from "@/utils/design-system/hooks/useResponsive";
import { getSizeFromBreakpoint } from "@/utils/design-system/breakpoints/breakpoints";

interface BogModalContentProps extends React.ComponentProps<
  typeof Dialog.Content
> {
  /** Additional class names to apply styles to the modal. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the modal. */
  style?: React.CSSProperties;
}

interface OpenState {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
}

interface BogModalProps extends React.ComponentProps<typeof Dialog.Root> {
  /** The size of the button. Values are "small", "medium", "large", or "responsive" which
   * makes the button automatically resize with the screen. */
  size?: "small" | "medium" | "large" | "responsive";
  /** Controls modal's open/closed state. Takes both {open, setOpen}, which are to be defined by React's useState
   * where open is a boolean value. Alternatively, neither is passed in and a default {open, setOpen} is generated. */
  openState?: OpenState;
  /** Whether the modal is open by default. Useful for when openState is not passed in. */
  defaultOpen?: boolean;
  /** Custom actions that occur when opening/closing the modal. */
  onOpenChange?: (open: boolean) => void;
  /** Whether the dialog is modal (blocks interaction with the rest of the interface) or not. */
  modal?: boolean;
  /** The button to close the modal. */
  closeButton?: ReactElement;
  /** The component that opens the modal. */
  trigger?: ReactElement;
  /** The props to configure the content of the modal. */
  contentProps?: BogModalContentProps;
  /** The title of the modal. */
  title?: ReactElement;
  /** The description of the modal. Ignored when children is provided. */
  description?: ReactElement;
  /** Custom body content (e.g. a form). When provided, replaces description and default action buttons. */
  children?: React.ReactNode;
}

const defaultCloseButton = (
  <XIcon size={ICON_SIZES.control} aria-hidden="true" />
);

const defaultTrigger = <BogButton>Click me!</BogButton>;

export default function BogModal({
  size = "responsive",
  openState,
  defaultOpen = false,
  onOpenChange,
  modal = true,
  closeButton = defaultCloseButton,
  trigger = defaultTrigger,
  contentProps,
  title = <h3>Modal Heading</h3>,
  description = (
    <span>
      Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod
      tempor incididunt ut labore et dolore magna aliqua.{" "}
    </span>
  ),
  children,
  ...props
}: BogModalProps) {
  const breakpoint = useResponsive();
  const responsiveSize =
    size === "responsive" ? getSizeFromBreakpoint(breakpoint) : size;

  const headerSizeClass = `${
    responsiveSize === "small"
      ? "text-mobile-heading-4 font-heading desktop:text-desktop-heading-4"
      : responsiveSize === "medium"
        ? "text-mobile-heading-3 font-heading desktop:text-desktop-heading-3"
        : "text-mobile-heading-2 font-heading desktop:text-desktop-heading-2"
  }`;

  const descriptionClass = `text-grey-text-weak ${
    responsiveSize === "small"
      ? "text-mobile-paragraph-2 font-paragraph desktop:text-desktop-paragraph-2"
      : "text-mobile-paragraph-1 font-paragraph desktop:text-desktop-paragraph-1"
  }`;

  const buttonSize: "small" | "medium" | "large" | "responsive" =
    responsiveSize === "large" ? "large" : "medium";

  const [internalOpen, internalSetOpen] = useState(defaultOpen);
  const open = openState ? openState.open : internalOpen;
  const setOpen = openState ? openState.setOpen : internalSetOpen;

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (onOpenChange) onOpenChange(newOpen);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={handleOpenChange}
      modal={modal}
      {...props}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-1000 bg-grey-fill-weak data-[state='closed']:animate-fade-out data-[state='open']:animate-fade-in" />
        <Dialog.Content
          {...contentProps}
          className={`fixed inset-[50%] z-1000 flex h-max max-w-[90vw] transform-[translate(-50%,-50%)] flex-col gap-[1.6rem]
              rounded-[1.6rem] bg-white px-[2.4rem] py-16 text-grey-text-strong
              shadow-[0_16px_25.1px_-2px_var(--color-grey-stroke-weak)] data-[state='closed']:animate-fade-out
              data-[state='open']:animate-fade-in ${styles[responsiveSize] ?? ""} ${contentProps?.className ?? ""}`}
          onPointerDownOutside={(e) => {
            if (!modal) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (!modal) e.preventDefault();
          }}
        >
          <div className="flex flex-row-reverse flex-wrap items-stretch justify-between gap-4">
            <Dialog.Close
              className={`${headerSizeClass} flex h-[1em] min-w-4 grow-0 cursor-pointer`}
            >
              {closeButton}
            </Dialog.Close>
            <Dialog.Title
              className={`${headerSizeClass} flex grow text-grey-text-strong`}
              asChild
            >
              {title}
            </Dialog.Title>
          </div>
          {children !== undefined ? (
            <div className="text-grey-text-weak">{children}</div>
          ) : (
            <>
              <Dialog.Description className={descriptionClass} asChild>
                {description}
              </Dialog.Description>
              <div className="flex flex-wrap gap-[1.6rem]">
                <BogButton
                  variant="secondary"
                  size={buttonSize}
                  onClick={() => handleOpenChange(false)}
                >
                  Secondary
                </BogButton>
                <BogButton
                  variant="primary"
                  size={buttonSize}
                  onClick={() => handleOpenChange(false)}
                >
                  Primary
                </BogButton>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const styles = {
  small: "w-[32.2rem]",
  medium: "w-158",
  large: "w-200",
};
