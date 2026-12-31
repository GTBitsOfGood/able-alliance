import { ICON_SIZES } from "@/styles/iconSizes";
import { InfoIcon, type Icon } from "@phosphor-icons/react";

const tooltipTrigger =
  "group relative inline-flex cursor-help items-center focus-visible:outline-2 focus-visible:outline-brand-text focus-visible:outline-offset-2";
const tooltip = `pointer-events-none absolute top-[calc(100%+0.8rem)] right-0 z-10 hidden w-[min(24rem,65vw)]
  rounded-[0.4rem] bg-brand-text px-[1.2rem] py-[0.8rem] text-desktop-small font-normal text-solid-bg-base
  group-hover:block group-focus:block`;

interface DashboardMetric {
  label: string;
  value: number;
  total?: number;
  info?: string;
  description?: string;
  change?: {
    value: number | null;
    description: string;
    increaseIsGood: boolean;
  };
  Icon: Icon;
}

const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export default function DashboardMetrics({
  metrics,
  compact = false,
}: {
  metrics: DashboardMetric[];
  compact?: boolean;
}) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] gap-[1.6rem]">
      {metrics.map(
        ({ label, value, total, info, description, change, Icon }) => (
          <div
            key={label}
            className={`grid min-w-0 items-center gap-[0.8rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base ${
              compact
                ? "grid-cols-[auto_minmax(0,1fr)_auto] px-[1.6rem] py-[1.2rem]"
                : "grid-cols-[auto_minmax(0,1fr)] p-[1.6rem]"
            }`}
          >
            <Icon
              size={ICON_SIZES.control}
              className="box-content block rounded-[0.6rem] bg-brand-fill p-[0.6rem] text-brand-text"
              aria-hidden="true"
            />
            <dt className="text-(length:--text-mobile-paragraph-2) leading-[135%] font-semibold">
              <span className="inline-flex items-center gap-[0.6rem]">
                {label}
                {info && (
                  <span
                    className={`${tooltipTrigger} shrink-0 leading-none`}
                    tabIndex={0}
                    aria-label={info}
                  >
                    <InfoIcon size={ICON_SIZES.inline} aria-hidden="true" />
                    <span className={tooltip} role="tooltip">
                      {info}
                    </span>
                  </span>
                )}
              </span>
              {description && (
                <span className="mt-[0.2rem] block text-(length:--text-desktop-small) font-normal text-grey-text-weak">
                  {description}
                </span>
              )}
            </dt>
            <dd
              className={`font-heading leading-[120%] text-brand-text tabular-nums ${
                compact
                  ? "text-(length:--text-desktop-heading-3)"
                  : "col-2 text-(length:--text-desktop-heading-2)"
              } ${change ? "flex flex-wrap items-center justify-end gap-[0.8rem]" : ""}`}
            >
              {number.format(value)}
              {change && (
                <span
                  className={`${tooltipTrigger} rounded-[0.4rem] bg-grey-fill-weak px-[0.6rem] py-[0.3rem]
                    font-paragraph text-desktop-small font-semibold text-grey-text-weak
                    data-[tone=negative]:bg-status-red-fill data-[tone=negative]:text-status-red-text
                    data-[tone=positive]:bg-status-green-fill data-[tone=positive]:text-status-green-text`}
                  data-tone={
                    change.value === 0
                      ? "neutral"
                      : change.value === null || change.value > 0
                        ? change.increaseIsGood
                          ? "positive"
                          : "negative"
                        : change.increaseIsGood
                          ? "negative"
                          : "positive"
                  }
                  tabIndex={0}
                  aria-label={`${change.value === null ? "New" : percent.format(change.value)}. ${change.description}`}
                >
                  {change.value === null ? "New" : percent.format(change.value)}
                  <span className={tooltip} role="tooltip">
                    {change.description}
                  </span>
                </span>
              )}
              {total !== undefined && (
                <small className="font-paragraph text-(length:--text-mobile-paragraph-2) whitespace-nowrap text-grey-text-weak">
                  {" "}
                  / {number.format(total)}
                </small>
              )}
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}
