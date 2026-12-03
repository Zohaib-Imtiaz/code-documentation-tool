import type { FeedbackAnimation } from "animations/motion.d";
import type { HTMLAttributes, ReactNode } from "react";

export type StatusMessageTone = "info" | "success" | "warning" | "error";

export interface StatusMessageProps extends HTMLAttributes<HTMLDivElement> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  tone?: StatusMessageTone;
  title?: string;
  live?: "off" | "polite" | "assertive";
  children: ReactNode;
}
