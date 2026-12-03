import { useReducedMotion } from "animations/use-reduced-motion";
import { revealFrames } from "animations/reveal-frames";
import type { RevealOptions } from "animations/motion.d";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Retains an exiting surface until its reveal animation ends, while the consumer disables interaction immediately.
 * @param open Controlled visibility; reopening cancels the old exit and continues from its current visual state.
 * @param ref The consumer's measured surface, mounted whenever the returned presence value is true.
 * @param options Typed reveal behavior; default is expand, with a synchronous path for none or reduced motion.
 * @returns Whether to keep the surface mounted. Consumers set inert/aria-hidden from open, not from presence.
 * @remarks Cleanup cancels only owned animations. Missing Web Animations support closes synchronously.
 */
export function useReveal(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
  { animation, kind }: RevealOptions,
): boolean {
  const reduced = useReducedMotion();
  const enabled =
    animation !== "none" &&
    !reduced &&
    typeof Element !== "undefined" &&
    typeof Element.prototype.animate === "function";
  const [presence, setPresence] = useState({ open, enabled, present: open });
  if (presence.open !== open || presence.enabled !== enabled)
    setPresence({ open, enabled, present: open || (enabled && presence.present) });
  const present = open || (enabled && presence.present);
  const current = useRef<Animation | null>(null);
  useLayoutEffect(
    /** Measures the rendered surface and plays a cancellable entry or exit; only the latest exit may unmount. No arguments. Returns: optional cleanup function. */ () => {
      const element = ref.current;
      const previous = current.current;
      const view = element?.ownerDocument.defaultView;
      const interrupted = previous?.playState === "running" || previous?.playState === "paused";
      const axis =
        kind === "pane" &&
        element?.parentElement &&
        !view?.getComputedStyle(element.parentElement).flexDirection.startsWith("column")
          ? "width"
          : "height";
      const visibleExtent = element?.getBoundingClientRect()[axis] ?? 0;
      const visibleOpacity = element && view ? view.getComputedStyle(element).opacity : "1";
      const visibleScale = element && view ? view.getComputedStyle(element).scale : "none";
      previous?.cancel();
      current.current = null;
      if (!element || !present || !enabled) return;
      if (element.closest('[data-dv-animation="none"]')) {
        if (!open)
          queueMicrotask(
            /** Settles inherited motion opt-out before paint without replaying an exit. No arguments. Returns: void. */ () =>
              setPresence(
                /** Preserves a reopened surface when deferred opt-out cleanup runs. Inputs: state. Returns: current or settled presence. */ (
                  state,
                ) => (state.open ? state : { ...state, present: false }),
              ),
          );
        return;
      }
      const frames = revealFrames(
        open,
        kind === "pane" && axis === "width" ? element.scrollWidth : element.scrollHeight,
        { animation, kind, axis },
      );
      if (interrupted) {
        frames[0] = {
          opacity: visibleOpacity,
          ...(kind === "pane" || (kind === "disclosure" && animation !== "fade")
            ? { [axis]: `${visibleExtent}px` }
            : animation === "fade"
              ? {}
              : { scale: visibleScale }),
        };
      }
      const style = view?.getComputedStyle(element);
      const durationToken = `--dv-${kind === "pane" ? "pane" : kind === "disclosure" && animation !== "fade" ? "disclosure" : "reveal"}-${open ? "enter" : "exit"}`;
      const duration = parseFloat(style?.getPropertyValue(durationToken) || (open ? "220" : "160"));
      const easingToken = kind === "pane" ? "--dv-ease" : open ? "--dv-ease-out" : "--dv-ease-in";
      const effect = element.animate(frames, {
        id: "dv-reveal",
        duration: Number.isFinite(duration) ? duration : 220,
        easing: style?.getPropertyValue(easingToken).trim() || (open ? "ease-out" : "ease-in"),
        fill: "both",
      });
      current.current = effect;
      effect.onfinish =
        /** Settles only the current animation and releases layout constraints after entry or unmounts after exit. No arguments. Returns: void. */ () => {
          if (current.current !== effect) return;
          if (!open) {
            setPresence(
              /** Releases exiting content only if the controlled surface has not reopened. Inputs: state. Returns: the current or settled presence snapshot. */ (
                state,
              ) => (state.open ? state : { ...state, present: false }),
            );
            effect.onfinish = null;
          } else {
            effect.cancel();
            current.current = null;
          }
        };
      return /** Cancels the active reveal after unmount without allowing a stale completion callback to update state. No arguments. Returns: void. */ () => {
        effect.onfinish = null;
      };
    },
    [animation, enabled, kind, open, present, ref],
  );
  useLayoutEffect(
    /** Installs unmount cleanup for any reveal still owned by this surface. No arguments. Returns: cleanup function. */ () =>
      /** Cancels the current animation before the surface is discarded. No arguments. Returns: void. */ () => {
        current.current?.cancel();
        current.current = null;
      },
    [],
  );
  return present;
}
