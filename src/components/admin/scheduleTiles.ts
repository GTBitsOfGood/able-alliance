import styles from "./schedule.module.css";

export const rideTiles = {
  existing: { label: "Scheduled", style: styles.existing },
  proposed: { label: "Proposed", style: styles.proposed },
  requested: { label: "Requested", style: styles.requested },
  change: { label: "Admin review", style: styles.change },
  studentChange: { label: "Awaiting student", style: styles.studentChange },
};

export const legendGroups = [
  {
    label: "Ride status",
    tiles: [rideTiles.existing, rideTiles.proposed, rideTiles.requested],
  },
  {
    label: "Change requests",
    tiles: [rideTiles.change, rideTiles.studentChange],
  },
];
