import {
  estDateKey,
  formatEstDate,
  isEstToday,
  withDelay,
} from "@/utils/dateEst";

export default function UpNextHeading({
  id,
  pickupTime,
  delayMinutes = 0,
}: {
  id: string;
  pickupTime?: string;
  delayMinutes?: number | null;
}) {
  const date = pickupTime
    ? withDelay(new Date(pickupTime), delayMinutes ?? 0)
    : null;
  const showDate = date && !isEstToday(date);

  return (
    <div className="flex flex-wrap items-baseline gap-[0.8rem_1.6rem]">
      <h2
        id={id}
        className="m-0 text-grey-text-strong [font:400_3.2rem/4rem_var(--font-heading-display)] tablet-down:text-[2.4rem] tablet-down:leading-[3.2rem]"
      >
        Up Next
      </h2>
      {showDate && (
        <time
          className="m-0 text-grey-text-weak [font:400_1.8rem/2.4rem_var(--font-paragraph)]"
          dateTime={estDateKey(date)}
        >
          {formatEstDate(date, {
            weekday: "long",
            month: "long",
            day: "numeric",
            ...(estDateKey(date).slice(0, 4) !==
            estDateKey(new Date()).slice(0, 4)
              ? { year: "numeric" }
              : {}),
          })}
        </time>
      )}
    </div>
  );
}
