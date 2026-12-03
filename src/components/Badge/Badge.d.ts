import type { FeedbackAnimation } from "animations/motion.d";
import type { HTMLAttributes } from "react";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger" | "muted";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  tone?: BadgeTone;
  size?: "compact" | "default";
  color?: string;
  truncate?: boolean;
}
