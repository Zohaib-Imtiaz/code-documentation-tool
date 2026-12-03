import type { SurfaceAnimation } from "animations/motion.d";
import type { ReactNode, RefObject } from "react";

export type DialogCloseReason = "close-button" | "escape" | "backdrop" | "programmatic";

export type DialogSize = "default" | "medium" | "large" | "wide" | "full";

export type DialogHeight = "content" | "tall" | "viewport";

export interface DialogProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: SurfaceAnimation;
  open: boolean;
  onOpenChange: (open: boolean, reason: DialogCloseReason) => void;
  title: ReactNode;
  description?: ReactNode;
  modal?: boolean;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  /** Disables the shared close button, Escape and backdrop dismissal during a guarded commit. Consumer-controlled visibility remains available. */
  closeDisabled?: boolean;
  /** Replaces the shared close-control glyph, for example with a minimize icon for a background task. */
  closeIcon?: ReactNode;
  /** Accessible action name for the shared close control. */
  closeLabel?: string;
  role?: "dialog" | "alertdialog";
  initialFocus?: "first" | "close" | RefObject<HTMLElement | null>;
  size?: DialogSize;
  height?: DialogHeight;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  bodyPadding?: "default" | "none";
  footer?: ReactNode;
  labelledBy?: string;
}
