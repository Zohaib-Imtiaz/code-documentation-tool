import type { RevealAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

export type SnackbarTone = "neutral" | "info" | "success" | "warning" | "error";
export type SnackbarPlacement =
  "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";
export type SnackbarDismissReason = "close" | "timeout";

export interface SnackbarProps {
  open: boolean;
  onOpenChange: (open: boolean, reason: SnackbarDismissReason) => void;
  children: ReactNode;
  /** Plain-text live announcement for structured content. Prevents progress controls/actions from being duplicated in the live region. */
  announcement?: string;
  tone?: SnackbarTone;
  placement?: SnackbarPlacement;
  size?: "compact" | "default";
  /** Content follows its message; wide reserves a bounded viewport width for changing task progress. */
  width?: "content" | "wide";
  animation?: RevealAnimation;
  /** Zero (the default) keeps feedback visible until explicitly dismissed. Positive durations pause during hover, focus and hidden tabs. */
  duration?: number;
  dismissible?: boolean;
  closeLabel?: string;
  action?: { label: string; onClick: () => void };
  /** Renders within a preview or a layout slot instead of the viewport. */
  inline?: boolean;
}
