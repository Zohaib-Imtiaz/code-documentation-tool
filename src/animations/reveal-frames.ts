import type { RevealOptions } from "animations/motion.d";

/** Builds placement-safe entry or exit frames for a measured disclosure, popup or layout pane.
 * @param open Whether the surface is revealing; closing frames reverse the same path.
 * @param extent Measured layout extent in pixels; popup positioning never changes during animation.
 * @param options Reveal effect and surface kind selected by the component contract.
 * @returns Web Animations frames. Panes reserve their layout extent, disclosures expand vertically, and popups preserve placement transforms. Fade-only popups/disclosures change opacity.
 */
export function revealFrames(open: boolean, extent: number, options: RevealOptions): Keyframe[] {
  const fade = options.animation === "fade";
  const from: Keyframe = { opacity: 0 };
  const to: Keyframe = { opacity: 1 };
  if (!fade && options.kind === "disclosure") {
    from.height = "0px";
    to.height = `${extent}px`;
  }
  if (options.kind === "pane") {
    const axis = options.axis ?? "width";
    from[axis] = "0px";
    to[axis] = `${extent}px`;
  }
  if (!fade && options.kind === "popup") {
    from.scale = "1 .96";
    to.scale = "1 1";
  }
  return open ? [from, to] : [to, from];
}
