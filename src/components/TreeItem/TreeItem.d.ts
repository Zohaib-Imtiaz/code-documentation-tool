import type { FeedbackAnimation } from "animations/motion.d";
import type { ReactNode } from "react";
export interface TreeItemProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  id: string;
  label: string;
  level: number;
  position: number;
  setSize: number;
  selected?: boolean;
  focused?: boolean;
  disabled?: boolean;
  expanded?: boolean;
  density?: "compact" | "default";
  nodePath?: string;
  children: ReactNode;
  icon?: ReactNode;
  onIconClick?: () => void;
  metadata?: ReactNode;
  onSelect: () => void;
  onToggle?: () => void;
}
