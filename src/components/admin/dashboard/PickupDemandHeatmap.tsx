"use client";

import { useRef, useState, type KeyboardEvent } from "react";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

interface Interval {
  minuteOfDay: number;
  label: string;
  fullLabel: string;
}

export default function PickupDemandHeatmap({
  intervals,
  counts,
}: {
  intervals: Interval[];
  counts: number[][];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [detail, setDetail] = useState<string>();
  const peak = Math.max(0, ...counts.flat());

  function move(
    event: KeyboardEvent<HTMLButtonElement>,
    row: number,
    column: number,
  ) {
    let nextRow = row;
    let nextColumn = column;
    switch (event.key) {
      case "ArrowRight":
        nextColumn += 1;
        break;
      case "ArrowLeft":
        nextColumn -= 1;
        break;
      case "ArrowDown":
        nextRow += 1;
        break;
      case "ArrowUp":
        nextRow -= 1;
        break;
      case "Home":
        nextColumn = 0;
        break;
      case "End":
        nextColumn = intervals.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    nextRow = Math.max(0, Math.min(weekdays.length - 1, nextRow));
    nextColumn = Math.max(0, Math.min(intervals.length - 1, nextColumn));
    ref.current
      ?.querySelector<HTMLButtonElement>(
        `[data-cell="${nextRow * intervals.length + nextColumn}"]`,
      )
      ?.focus();
  }

  return (
    <section
      className="col-span-full flex min-w-0 scroll-mt-(--layout-content-pad-y) flex-col gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[2.4rem] max-tablet:p-[1.6rem]"
      aria-labelledby="weekday-demand"
    >
      <div className="flex flex-wrap items-start justify-between gap-[1.2rem_2.4rem]">
        <div>
          <h2
            id="weekday-demand"
            className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3"
          >
            Demand by Weekday and Time
          </h2>
          <p className="m-0 mt-[0.4rem] text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
            Total rides per 15-minute interval
          </p>
        </div>
        <div
          className="flex items-center gap-[0.4rem] text-(length:--text-desktop-small) text-grey-text-weak"
          aria-label={`Color scale: zero to ${peak} rides`}
        >
          <span>0</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <span
              key={level}
              className="size-[1.6rem] rounded-[0.3rem]"
              style={{ backgroundColor: heatColors[level] }}
              aria-hidden="true"
            />
          ))}
          <span>{peak.toLocaleString()} rides</span>
        </div>
      </div>
      <div ref={ref} className="overflow-x-auto p-[0.4rem]">
        <table className="w-full min-w-440 table-fixed [border-spacing:0.4rem_0.6rem] text-(length:--text-desktop-small)">
          <caption className="sr-only">
            Scheduled pickup demand across all statuses. Use arrow keys to
            explore time intervals and weekdays.
          </caption>
          <thead>
            <tr>
              <th className={dayHeader} scope="col">
                <span className="sr-only">Weekday</span>
              </th>
              {intervals.map(({ minuteOfDay, label }, column) => (
                <th
                  key={minuteOfDay}
                  scope="col"
                  className="relative h-16 text-left font-normal text-grey-text-weak"
                >
                  <span
                    className={
                      column % 4 === 0
                        ? `absolute bottom-[0.6rem] whitespace-nowrap ${column === intervals.length - 1 ? "right-0" : ""}`
                        : "sr-only"
                    }
                  >
                    {label.replace(" AM", "a").replace(" PM", "p")}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekdays.map((day, row) => (
              <tr key={day}>
                <th className={dayHeader} scope="row">
                  {day.slice(0, 3)}
                </th>
                {intervals.map(({ minuteOfDay, fullLabel }, column) => {
                  const count = counts[row]?.[column] ?? 0;
                  const description = `${day}, ${fullLabel}: ${count.toLocaleString()} ${count === 1 ? "ride" : "rides"}`;
                  const index = row * intervals.length + column;
                  return (
                    <td className="h-[4.8rem] p-0" key={minuteOfDay}>
                      <button
                        type="button"
                        data-cell={index}
                        className="block size-full cursor-crosshair rounded-[0.3rem] hover:outline-2 hover:outline-offset-1 hover:outline-brand-text"
                        style={{
                          backgroundColor:
                            heatColors[
                              count === 0 ? 0 : Math.ceil((count / peak) * 4)
                            ],
                        }}
                        aria-label={description}
                        tabIndex={active === index ? 0 : -1}
                        onMouseEnter={() => setDetail(description)}
                        onFocus={() => {
                          setActive(index);
                          setDetail(description);
                        }}
                        onKeyDown={(event) => move(event, row, column)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 min-h-[2.1rem] text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
        {detail ??
          "Hover or focus a cell to see its ride count. Use arrow keys to explore."}
      </p>
    </section>
  );
}

const dayHeader =
  "sticky left-0 z-1 h-16 w-[5.6rem] bg-solid-bg-base text-left font-semibold text-grey-text-weak";

const heatColors = [0, 25, 50, 75, 100].map(
  (percent) =>
    `color-mix(in srgb, var(--color-brand-text) ${percent}%, var(--color-brand-fill))`,
);
