import type { Metadata } from "next";
import { PTS_CONTACT } from "@/constants/contact";
import { ICON_SIZES } from "@/styles/iconSizes";
import {
  EnvelopeIcon,
  MapPinIcon,
  PhoneIcon,
} from "@phosphor-icons/react/dist/ssr";

export default function ContactPage() {
  const sectionClass =
    "grid items-start gap-[1.6rem] py-[3.2rem] first:pt-0 last:pb-0 tablet:grid-cols-[1fr_2fr]";
  const headingClass =
    "m-0 flex items-center gap-[0.8rem] font-heading text-mobile-heading-4 text-grey-text-strong desktop:text-desktop-heading-4";
  const linkClass =
    "w-fit max-w-full text-brand-text underline underline-offset-4 hover:text-brand-pressed focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-text";

  return (
    <main className="bg-solid-bg-base px-(--layout-content-pad-x) py-(--layout-content-pad-y)">
      <div className="mx-auto flex w-full max-w-(--layout-content-max) flex-col gap-[3.2rem]">
        <header className="flex flex-col gap-[0.8rem]">
          <h1 className="m-0 text-mobile-heading-2 text-grey-text-strong desktop:text-desktop-heading-2">
            Contact Us
          </h1>
        </header>

        <div className="divide-y divide-grey-stroke-weak rounded-[0.8rem] border border-grey-off-state bg-solid-bg-base p-[2.4rem] tablet:p-[3.2rem]">
          <section aria-labelledby="phone-heading" className={sectionClass}>
            <h2 id="phone-heading" className={headingClass}>
              <PhoneIcon size={ICON_SIZES.control} aria-hidden="true" />
              Phone
            </h2>
            <div className="flex min-w-0 flex-col gap-[0.8rem]">
              <p className="m-0 text-grey-text-weak">
                {PTS_CONTACT.dispatchLabel}
              </p>
              <a href={PTS_CONTACT.phoneHref} className={linkClass}>
                {PTS_CONTACT.phone}
              </a>
            </div>
          </section>

          <section aria-labelledby="email-heading" className={sectionClass}>
            <h2 id="email-heading" className={headingClass}>
              <EnvelopeIcon size={ICON_SIZES.control} aria-hidden="true" />
              Email
            </h2>
            <a
              href={`mailto:${PTS_CONTACT.email}`}
              className={`${linkClass} wrap-anywhere`}
            >
              {PTS_CONTACT.email}
            </a>
          </section>

          <section aria-labelledby="address-heading" className={sectionClass}>
            <h2 id="address-heading" className={headingClass}>
              <MapPinIcon size={ICON_SIZES.control} aria-hidden="true" />
              Address
            </h2>
            <address className="flex flex-col gap-[0.8rem] text-mobile-paragraph-1 text-grey-text-strong not-italic desktop:text-desktop-paragraph-1">
              <span>{PTS_CONTACT.office}</span>
              <span className="text-grey-text-weak">
                {PTS_CONTACT.street}
                <br />
                {PTS_CONTACT.city}
              </span>
            </address>
          </section>
        </div>
      </div>
    </main>
  );
}
