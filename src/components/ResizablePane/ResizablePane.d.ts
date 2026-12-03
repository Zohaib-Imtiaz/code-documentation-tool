import type { FeedbackAnimation } from "animations/motion.d";
import type { HTMLAttributes, Ref } from "react";

export interface ResizablePaneProps extends HTMLAttributes<HTMLElement> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  storageKey?: string;
  handleLabel?: string;
  rootClassName?: string;
  paneRef?: Ref<HTMLElement>;
}
