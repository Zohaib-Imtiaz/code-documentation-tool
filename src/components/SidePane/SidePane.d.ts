import type { SurfaceAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

export interface SidePaneProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: SurfaceAnimation;
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  mode?: "inline" | "overlay";
  size?: "default" | "wide";
  variant?: "framed" | "edge";
  onClose?: () => void;
  /** Runs after the pane finishes closing, or immediately when motion is disabled. */
  onAfterClose?: () => void;
  closeOnEscape?: boolean;
  className?: string;
  bodyClassName?: string;
  bodyPadding?: "default" | "none";
  footer?: ReactNode;
  labelledBy?: string;
}
