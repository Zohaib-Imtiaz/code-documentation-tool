import type { RevealAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

import type { ButtonVariant } from "components/Button/Button";

import type { ControlSize, Placement } from "components/shared/types";

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
}

export interface MenuButtonProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: RevealAnimation;
  label: ReactNode;
  startIcon?: ReactNode;
  items: readonly MenuItem[];
  disabled?: boolean;
  className?: string;
  variant?: ButtonVariant;
  size?: ControlSize;
  placement?: Placement;
}
