import styles from "./styles.module.css";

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
        className={`${compact ? (time ? styles.compactTime : styles.compact) : time ? styles.time : ""} ${changed ? styles.changed : ""}`}
      >
        <span className="sr-only">
          {changed ? "Proposed" : "Current"} {label}:{" "}
        </span>
        {proposed}
      </span>
      {changed && (
        <del className={styles.original}>
          <span className="sr-only">Original {label}: </span>
          {original}
        </del>
      )}
    </>
  );
}
