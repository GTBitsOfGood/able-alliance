export const buttonStyles = {
  responsive:
    "p-[0.4rem] text-mobile-small tablet:p-[0.8rem] tablet:text-mobile-paragraph-2 desktop:px-[1.2rem] desktop:py-[0.8rem] desktop:text-desktop-paragraph-1",
  small: "p-[0.4rem] text-mobile-small desktop:text-desktop-small",
  medium: "p-[0.8rem] text-mobile-paragraph-2 desktop:text-desktop-paragraph-2",
  large:
    "py-[0.8rem] px-[1.2rem] text-mobile-paragraph-1 desktop:text-desktop-paragraph-1",
  primary:
    "bg-brand-text text-white enabled:hover:bg-brand-hover enabled:active:bg-brand-text disabled:cursor-not-allowed disabled:bg-grey-fill-weak disabled:text-grey-off-state",
  secondary: `border border-brand-stroke-strong bg-white text-brand-text enabled:hover:border-brand-hover
      enabled:hover:text-brand-hover enabled:active:border-brand-stroke-strong enabled:active:text-brand-hover
      disabled:cursor-not-allowed disabled:border-grey-stroke-weak disabled:text-grey-off-state`,
  tertiary:
    "bg-transparent text-brand-text enabled:hover:text-brand-hover enabled:active:text-brand-text disabled:cursor-not-allowed disabled:text-grey-off-state",
};

export const switchSizes = {
  responsive: {
    track:
      "w-[3.3rem] h-[1.8rem] px-[0.3rem] tablet:w-[4.4rem] tablet:h-[2.4rem] tablet:px-[0.35rem] desktop:w-20 desktop:h-[2.7rem] desktop:px-[0.45rem]",
    thumb: "size-[1.35rem] tablet:size-[1.8rem] desktop:size-[2.05rem]",
  },
  small: {
    track: "w-[3.3rem] h-[1.8rem] px-[0.3rem]",
    thumb: "size-[1.35rem]",
  },
  medium: {
    track: "w-[4.4rem] h-[2.4rem] px-[0.35rem]",
    thumb: "size-[1.8rem]",
  },
  large: {
    track: "w-20 h-[2.7rem] px-[0.45rem]",
    thumb: "size-[2.05rem]",
  },
};

export const modalHeaderSizes = {
  small: "font-heading text-mobile-heading-4 desktop:text-desktop-heading-4",
  medium: "font-heading text-mobile-heading-3 desktop:text-desktop-heading-3",
  large: "font-heading text-mobile-heading-2 desktop:text-desktop-heading-2",
  responsive:
    "font-heading text-mobile-heading-4 tablet:text-mobile-heading-3 desktop:text-desktop-heading-2",
};

export const modalDescriptionSizes = {
  small: "text-mobile-paragraph-2 desktop:text-desktop-paragraph-2",
  medium: "text-mobile-paragraph-1 desktop:text-desktop-paragraph-1",
  large: "text-mobile-paragraph-1 desktop:text-desktop-paragraph-1",
  responsive:
    "text-mobile-paragraph-2 tablet:text-mobile-paragraph-1 desktop:text-desktop-paragraph-1",
};

export const modalSizes = {
  responsive: "w-[32.2rem] tablet:w-158 desktop:w-200",
  small: "w-[32.2rem]",
  medium: "w-158",
  large: "w-200",
};
