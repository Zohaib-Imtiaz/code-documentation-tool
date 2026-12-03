import type { FeedbackAnimation } from "animations/motion.d";
import type { HTMLAttributes, ReactNode } from "react";

export interface StatisticProps extends Omit<HTMLAttributes<HTMLDivElement>, "color"> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  value: ReactNode;
  label: ReactNode;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
  size?: "compact" | "default";
  color?: string;
}
