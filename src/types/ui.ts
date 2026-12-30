import type { MouseEvent, ReactNode } from "react";

export interface IconProps {
  icon: ReactNode;
  position: "left" | "right";
  onClick?: (e: MouseEvent) => void;
}
