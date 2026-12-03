import type { CustomIconMap } from "core/IconTheme/custom-icons";
import type { FeedbackAnimation } from "animations/motion.d";
export interface WorkspaceIconProps {
  animation?: FeedbackAnimation;
  node: { name: string; type: "file" | "folder" };
  expanded?: boolean;
  theme?: string;
  customMap?: CustomIconMap;
  size?: number;
}
