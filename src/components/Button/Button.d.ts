import type { ButtonAnimation } from "animations/motion.d";
import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode, Ref } from "react";

import type { ControlSize } from "components/shared/types";

export type ButtonVariant =
  "primary" | "secondary" | "default" | "text" | "danger" | "warning" | "success";

export interface SharedButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "disabled" | "color"
> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: ButtonAnimation;
  variant?: ButtonVariant;
  size?: ControlSize;
  loading?: boolean;
  disabled?: boolean;
  loadingLabel?: string;
  /** Decorative leading content; the shared fixed slot owns alignment and spacing. Keep icon nodes out of text children. */
  startIcon?: ReactNode;
  /** Decorative trailing content in a fixed slot; hidden while loading replaces the action label. */
  endIcon?: ReactNode;
  block?: boolean;
  align?: "center" | "start";
  contentLayout?: "inline" | "row" | "stack";
  textTone?: "primary" | "neutral" | "muted";
  shape?: "default" | "round";
  ref?: Ref<HTMLButtonElement>;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}

export type ButtonProps = SharedButtonProps &
  (
    | { iconOnly: true; "aria-label": string; children?: ReactNode }
    | { iconOnly?: false; children?: ReactNode }
  );
