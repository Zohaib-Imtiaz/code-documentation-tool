import type { RevealAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

import type { DismissReason } from "components/Popover/Popover";
import type { PopoverProps } from "components/Popover/Popover.d";

import type { Placement } from "components/shared/types";

export interface DropdownTriggerContext {
  open: boolean;
  toggle: () => void;
  close: () => void;
}

export interface DropdownProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: RevealAnimation;
  trigger: (context: DropdownTriggerContext) => ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  placement?: Placement;
  label?: string;
  className?: string;
  portal?: boolean;
  size?: PopoverProps["size"];
  padding?: PopoverProps["padding"];
  overflow?: PopoverProps["overflow"];
  onOpenChange?: (open: boolean, reason: DismissReason | "trigger") => void;
}
