import type { RefObject } from "react";

export type SurfaceCloseReason = "escape" | "backdrop" | "programmatic";

export type InitialSurfaceFocus = "first" | "close" | RefObject<HTMLElement | null>;

export interface Options {
  open: boolean;
  modal: boolean;
  initialFocus?: InitialSurfaceFocus;
  closeOnEscape: boolean;
  closeOnBackdrop: boolean;
  onClose: (reason: SurfaceCloseReason) => void;
}
