export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

export function belowDragThreshold(
  origin: { x: number; y: number },
  pointer: { clientX: number; clientY: number },
) {
  return Math.hypot(pointer.clientX - origin.x, pointer.clientY - origin.y) < 5;
}

export function scrollAtEdge(position: number, start: number, end: number) {
  if (position > end - 32) return 12;
  if (position < start + 32) return -12;
  return 0;
}
