export const rideTiles = {
  existing: {
    label: "Scheduled",
    style: "bg-status-yellow border border-transparent",
  },
  proposed: {
    label: "Proposed",
    style:
      "bg-brand-surface [border:0.1rem_dashed_var(--color-brand-stroke-strong)]",
  },
  requested: {
    label: "Requested",
    style: "bg-[#394e6a] text-white border border-[#314662]",
  },
  change: {
    label: "Admin review",
    style: "bg-[#ffd6dd] text-[#811b3b] border border-[#e56879]",
  },
  studentChange: {
    label: "Awaiting student",
    style: "bg-[#e5ddff] text-[#49347e] border border-[#a58ae6]",
  },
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
