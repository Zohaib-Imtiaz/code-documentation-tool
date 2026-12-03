import type { FeedbackAnimation } from "animations/motion.d";
import type { HTMLAttributes } from "react";

export interface ActivityLogEntry {
  timestamp?: string;
  date?: string;
  time?: string;
  userId?: string;
  text: string;
}

export interface ActivityLogProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  entries: readonly ActivityLogEntry[];
  label: string;
  limit?: number;
  variant?: "preview" | "full";
  emptyMessage?: string;
}
