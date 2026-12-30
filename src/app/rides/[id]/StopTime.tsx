type StopTimeProps = {
  /** Time to show now (already includes any delay). */
  time: string;
  /** Original time, shown struck through when the ride is delayed. */
  originalTime?: string;
};

function StopTime({ time, originalTime }: StopTimeProps) {
  return (
    <>
      <span
        className={`font-heading text-desktop-heading-2 whitespace-nowrap text-grey-text-strong tablet-down:text-[2.4rem] tablet-down:leading-[3.2rem] ${originalTime ? "text-status-red-text" : ""}`}
      >
        {time}
      </span>
      {originalTime && (
        <span className="font-paragraph text-desktop-paragraph-2 text-grey-text-weak line-through">
          <span className="sr-only">Originally </span>
          {originalTime}
        </span>
      )}
    </>
  );
}

export default StopTime;
