import type { CardAnimation } from "animations/motion.d";
import type { ComponentPropsWithoutRef, ElementType } from "react";

export interface CardOwnProps<T extends ElementType> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: CardAnimation;
  as?: T;
  tone?: "panel" | "raised" | "subtle" | "plain";
  padding?: "none" | "compact" | "default";
  interactive?: boolean;
  focusHighlight?: boolean;
  state?: "default" | "selected" | "success";
  /** Optional semantic color for the leading border; the shared Card owns its width and appearance. */
  accentColor?: string;
}

export type CardProps<T extends ElementType = "section"> = CardOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof CardOwnProps<T>>;
