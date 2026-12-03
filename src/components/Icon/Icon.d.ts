import type { FeedbackAnimation } from "animations/motion.d";
import type { IconName } from "shared/icons/icon-names.d";

export type IconSource =
  | { kind: "text"; value: string }
  | { kind: "image"; src: string; alt: string }
  | { kind: "path"; value: string };

export interface IconVisualProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export type IconProps = IconVisualProps &
  ({ name: IconName; source?: never } | { source: IconSource; name?: never }) &
  ({ decorative?: true; label?: never } | { decorative: false; label: string });

export type { IconName } from "shared/icons/icon-names.d";
