import type { FeedbackAnimation } from "animations/motion.d";
import type { BackgroundTask } from "core/BackgroundTasks/worker-pool.d";
export interface TaskProgressProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  task: BackgroundTask;
  size?: "default" | "compact";
  onCancel?: () => void;
  onDismiss?: () => void;
}
