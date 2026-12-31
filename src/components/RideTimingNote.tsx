import { ICON_SIZES } from "@/styles/iconSizes";
import { InfoIcon } from "@phosphor-icons/react";
export function RideTimingNote({
  className,
  inline = false,
}: {
  className?: string;
  inline?: boolean;
}) {
  const classes = [
    `flex items-start gap-[0.8rem] rounded-[0.4rem] border-l-[0.3rem] border-l-brand-text bg-brand-fill
      px-[1.1rem] py-[0.9rem] compact-form:gap-4 compact-form:px-[1.4rem] compact-form:py-[1.2rem]`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes}>
      <InfoIcon
        size={ICON_SIZES.inline}
        aria-hidden="true"
        className="mt-px shrink-0 text-brand-text compact-form:mt-[0.2rem]"
      />
      <div
        className={`flex ${inline ? "flex-row flex-wrap gap-x-[0.4rem] gap-y-[0.3rem]" : "flex-col gap-[0.3rem]"}`}
      >
        <p className={styles.text}>
          Please allow <strong>20–30 minutes</strong> of travel time within your
          trip window.
        </p>
        <p className={styles.text}>
          Rides during class transitions may be adjusted or shared due to
          demand.
        </p>
      </div>
    </div>
  );
}

const styles = {
  text: "m-0 font-paragraph text-[1.2rem] leading-[1.6rem] font-normal text-grey-text-strong compact-form:text-[1.4rem] compact-form:leading-[1.9rem]",
};
