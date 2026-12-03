import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
/** Subscribes to the browser's live motion preference without creating React state updates during mount effects.
 * @param notify React's external-store callback to request a fresh preference snapshot after an OS/browser change.
 * @returns Cleanup that removes the same listener; unavailable browser APIs need no subscription.
 */
function subscribe(notify: () => void): () => void {
  const media = typeof window !== "undefined" ? window.matchMedia?.(query) : undefined;
  if (!media)
    return /** Performs no work when the environment has no media-query subscription. No arguments. Returns: void. */ () => {};
  media.addEventListener("change", notify);
  return /** Removes the preference listener when the component unsubscribes. No arguments. Returns: void. */ () =>
    media.removeEventListener("change", notify);
}
/** Reads the current browser preference, treating an unavailable API as a request for static feedback.
 * @returns True when reduced motion is requested or the browser cannot report the preference.
 */
function snapshot(): boolean {
  return typeof window === "undefined" || !window.matchMedia || window.matchMedia(query).matches;
}
/** Keeps server-rendered markup static while preserving the same visibility semantics as client markup.
 * @returns True; server rendering never starts animation playback.
 */
function serverSnapshot(): boolean {
  return true;
}
/** Exposes a live, hydration-safe motion preference to reveal components.
 * @returns The reduced-motion preference; OS/browser changes cancel active playback through the reveal lifecycle.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
