import type { FeedbackAnimation } from "animations/motion.d";
import type { InputHTMLAttributes, ReactNode, Ref } from "react";

import type { ControlSize } from "components/shared/types";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  size?: ControlSize;
  /** Keeps the single native input focus ring inside constrained popup surfaces. */
  focusRing?: "outside" | "inside";
  prefix?: ReactNode;
  allowClear?: boolean;
  clearLabel?: string;
  onClear?: () => void;
  ref?: Ref<HTMLInputElement>;
}
