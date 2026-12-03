import type { RevealAnimation } from "animations/motion.d";
import type { ReactNode } from "react";
import type { CardProps } from "components/Card/Card.d";
import type { ButtonProps } from "components/Button/Button.d";

export interface ExpandableCardProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: RevealAnimation;
  title: ReactNode;
  summary?: ReactNode;
  actions?: ReactNode;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  children: ReactNode;
  className?: string;
  layout?: "inline" | "stacked";
  density?: "default" | "compact";
  tone?: CardProps["tone"];
  state?: CardProps["state"];
  bodyTone?: "inherit" | "subtle";
  accentColor?: CardProps["accentColor"];
  /** Selects the shared disclosure Button text color without consumer CSS overrides. */
  textTone?: ButtonProps["textTone"];
  disabled?: boolean;
}
