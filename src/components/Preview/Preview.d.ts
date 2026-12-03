import type { FeedbackAnimation } from "animations/motion.d";
import type { ReactNode } from "react";

export type PreviewState = "loading" | "empty" | "unsupported" | "error" | "ready";

export interface PreviewProps {
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: FeedbackAnimation;
  state?: PreviewState;
  /** Image provides one contained, consistent viewport for raster and SVG assets, independent of their intrinsic size. */
  variant?: "default" | "file" | "image";
  title?: string;
  children?: ReactNode;
  error?: ReactNode;
  icon?: ReactNode;
  description?: ReactNode;
  className?: string;
}
