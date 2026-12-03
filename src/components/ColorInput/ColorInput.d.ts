import type { FeedbackAnimation } from "animations/motion.d";
import type { InputHTMLAttributes, Ref } from "react";
import type { ControlSize } from "components/shared/types";

export interface ColorInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "size"
> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  ref?: Ref<HTMLInputElement>;
  block?: boolean;
  size?: ControlSize;
}
