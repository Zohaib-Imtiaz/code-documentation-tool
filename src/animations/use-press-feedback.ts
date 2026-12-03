import { useEffect, useState } from "react";
import type { PressFeedbackHandlers, PressFeedbackOptions } from "animations/use-press-feedback.d";

/** Keeps keyboard feedback depressed for the actual key hold; native :active owns pointer feedback.
 * @param options Motion eligibility and consumer keyboard/focus callbacks, preserved in their normal event phase.
 * @returns Presentation handlers and a held-key marker. Native activation, form behavior and the hit target remain unchanged.
 * @remarks Release, blur, window focus loss, visibility changes and disabling feedback all clear the held state.
 */
export function usePressFeedback<T extends HTMLElement>({
  enabled,
  onKeyDown,
  onKeyUp,
  onBlur,
}: PressFeedbackOptions<T>): PressFeedbackHandlers<T> {
  const [heldKey, setHeldKey] = useState<string | null>(null);
  if (!enabled && heldKey !== null) setHeldKey(null);
  useEffect(
    /** Releases a held key when the user leaves the window; listeners exist only during an active key press. No arguments. Returns: optional cleanup. */ () => {
      if (heldKey === null) return;
      /** Clears presentation state without activating the control. No arguments. Returns: void. */
      const release = (): void => setHeldKey(null);
      window.addEventListener("blur", release);
      document.addEventListener("visibilitychange", release);
      return /** Removes the same listeners on release or unmount. No arguments. Returns: void. */ () => {
        window.removeEventListener("blur", release);
        document.removeEventListener("visibilitychange", release);
      };
    },
    [heldKey],
  );
  return {
    "data-key-pressed": enabled && heldKey !== null ? true : undefined,
    /** Preserves consumer handling before starting eligible Space/Enter feedback. Inputs: event. Returns: void. */
    onKeyDown: (event) => {
      onKeyDown?.(event);
      if (
        enabled &&
        !event.defaultPrevented &&
        !event.repeat &&
        (event.key === " " || event.key === "Enter")
      )
        setHeldKey(event.key);
    },
    /** Releases the matching key before forwarding keyup; native activation remains the browser's responsibility. Inputs: event. Returns: void. */
    onKeyUp: (event) => {
      if (event.key === heldKey) setHeldKey(null);
      onKeyUp?.(event);
    },
    /** Clears keyboard feedback when focus leaves the control and preserves consumer blur behavior. Inputs: event. Returns: void. */
    onBlur: (event) => {
      setHeldKey(null);
      onBlur?.(event);
    },
  };
}
