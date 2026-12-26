import styles from "./styles.module.css";

function TimingInfoIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M10 9V14"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="10" cy="6.25" r="1" fill="currentColor" />
    </svg>
  );
}

export function RideTimingNote({
  className,
  inline = false,
}: {
  className?: string;
  inline?: boolean;
}) {
  const classes = [styles.note, inline ? styles.inline : "", className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes}>
      <TimingInfoIcon className={styles.icon} />
      <div className={styles.body}>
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
