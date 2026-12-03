import type { FeedbackAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

export interface FieldRenderContext {
  controlId: string;
  labelId: string;
  descriptionId?: string;
  errorId?: string;
  describedBy?: string;
  controlProps: {
    id: string;
    "aria-labelledby": string;
    "aria-describedby"?: string;
    "aria-invalid"?: boolean;
    required?: boolean;
  };
}

export interface FieldProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  label: ReactNode;
  description?: ReactNode;
  /** Places supporting text after the control when paired form controls must share a baseline. */
  descriptionPlacement?: "before" | "after";
  error?: ReactNode;
  required?: boolean;
  id?: string;
  /** Caption labels name custom triggers without browser label activation; focus labels target native inputs. */
  labelBehavior?: "focus" | "caption";
  kind?: "control" | "group";
  variant?: "default" | "compact" | "caption";
  children: ReactNode | ((context: FieldRenderContext) => ReactNode);
  className?: string;
}
