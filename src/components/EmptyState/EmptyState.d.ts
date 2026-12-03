import type { FeedbackAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

export interface EmptyStateProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
  size?: "default" | "compact";
}
