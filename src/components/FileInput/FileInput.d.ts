import type { FeedbackAnimation } from "animations/motion.d";
import type { ChangeEvent, InputHTMLAttributes } from "react";

export interface FileInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange"
> {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  label?: string;
  onFilesChange?: (files: FileList | null) => void;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  className?: string;
}
