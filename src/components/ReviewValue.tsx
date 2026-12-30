export default function ReviewValue({
  label,
  original,
  proposed,
  time = false,
  compact = false,
}: {
  label: string;
  original: string;
  proposed: string;
  time?: boolean;
  compact?: boolean;
}) {
  const changed = original !== proposed;

  return (
    <>
      <span
        className={`${
          compact
            ? time
              ? "font-heading text-desktop-heading-4 font-bold"
              : "text-mobile-paragraph-2"
            : time
              ? "whitespace-nowrap [font:700_3.2rem/4rem_var(--font-heading)] tablet-down:text-[2.4rem] tablet-down:leading-[3.2rem]"
              : ""
        } ${changed ? "font-bold text-status-blue-text" : ""}`}
      >
        <span className="sr-only">
          {changed ? "Proposed" : "Current"} {label}:{" "}
        </span>
        {proposed}
      </span>
      {changed && (
        <del className="text-grey-text-weak line-through decoration-1">
          <span className="sr-only">Original {label}: </span>
          {original}
        </del>
      )}
    </>
  );
}
