import type { FeedbackAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

export interface BreadcrumbItem {
  id: string;
  label: ReactNode;
  current?: boolean;
  onSelect?: () => void;
}

export interface BreadcrumbProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  items: readonly BreadcrumbItem[];
  label?: string;
  className?: string;
}
