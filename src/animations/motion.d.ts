/** Common component motion choices. `default` uses the component's interaction; `none` disables motion. */
export type FeedbackAnimation = "default" | "feedback" | "none";
/** Action buttons press without changing layout. `scale` is an alias for `press`. */
export type ButtonAnimation = FeedbackAnimation | "press" | "scale";
/** Disclosure and popup content can reveal progressively or cross-fade. Triggers never scale. */
export type RevealAnimation = "default" | "expand" | "fade" | "none";
/** Dialogs and panes retain their native semantics while their surfaces enter. */
export type SurfaceAnimation = "default" | "fade" | "slide" | "none";
/** Cards can expose surface entry motion or press feedback when interactive. */
export type CardAnimation = ButtonAnimation | SurfaceAnimation;
export interface RevealOptions {
  kind: "disclosure" | "popup" | "pane";
  animation: RevealAnimation;
  /** Inline panes reserve horizontal space, or vertical space in a stacked layout. */
  axis?: "width" | "height";
}
