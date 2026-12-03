import type { FeedbackAnimation } from "animations/motion.d";
import type { InputHTMLAttributes, Ref, ReactNode } from "react";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  label?: ReactNode;
  indeterminate?: boolean;
  ref?: Ref<HTMLInputElement>;
}
