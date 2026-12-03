import type { FeedbackAnimation } from "animations/motion.d";
import type { Ref, TextareaHTMLAttributes } from "react";

import type { ControlSize } from "components/shared/types";

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  size?: ControlSize;
  ref?: Ref<HTMLTextAreaElement>;
}
