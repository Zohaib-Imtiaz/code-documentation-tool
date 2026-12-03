import type { RevealAnimation } from "animations/motion.d";
import type { ReactNode, RefObject } from "react";

import type { Placement } from "components/shared/types";

export type DismissReason = "escape" | "outside" | "programmatic";

export interface PopoverProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: RevealAnimation;
  open: boolean;
  onOpenChange?: (open: boolean, reason: DismissReason) => void;
  trigger: ReactNode;
  children: ReactNode;
  /** Keeps the positioning anchor equal to the visible trigger width. */
  anchorWidth?: "default" | "fill" | "content";
  placement?: Placement;
  label?: string;
  className?: string;
  portal?: boolean;
  size?: "default" | "wide";
  padding?: "default" | "comfortable";
  overflow?: "auto" | "visible";
  returnFocusRef?: RefObject<HTMLElement | null>;
}
