import type { FeedbackAnimation } from "animations/motion.d";
export interface AvatarProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  name: string;
  src?: string;
  size?: "small" | "default" | "large";
  decorative?: boolean;
  className?: string;
}
