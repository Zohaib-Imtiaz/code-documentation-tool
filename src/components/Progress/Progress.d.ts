import type { FeedbackAnimation } from "animations/motion.d";
export interface ProgressProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  value?: number;
  min?: number;
  max?: number;
  label: string;
  /** Ellipsis keeps rapidly changing filenames on one line while preserving the complete accessible label. */
  labelOverflow?: "wrap" | "ellipsis";
  indeterminate?: boolean;
  className?: string;
}
