import { useEffect, useEffectEvent, useRef, useState } from "react";

/** Counts only visible, unpaused time; the latest consumer callback handles expiry without stealing focus.
 * @param open Whether the current notification is visible; reopening starts a fresh lifetime.
 * @param duration Milliseconds to remain visible, or zero for persistent feedback.
 * @param paused Whether a pointer or keyboard user is interacting with the notification.
 * @param onTimeout Latest consumer-owned dismissal command.
 * @returns No value. Owns one timer and one visibility listener; cleans both on close or unmount.
 */
export function useAutoDismiss(
  open: boolean,
  duration: number,
  paused: boolean,
  onTimeout: () => void,
): void {
  const remaining = useRef(duration);
  const [hidden, setHidden] = useState(
    /** Reads initial document visibility safely during server rendering. Returns: whether the document is hidden. */ () =>
      typeof document !== "undefined" && document.hidden,
  );
  const expire = useEffectEvent(onTimeout);
  useEffect(
    /** Resets the lifetime only when the notification opens or its configured duration changes. Returns: void. */ () => {
      remaining.current = Math.max(0, duration);
    },
    [open, duration],
  );
  useEffect(
    /** Subscribes to browser visibility changes so background tabs do not consume reading time. Returns: listener cleanup. */ () => {
      /** Captures the document's current visibility. Returns: void. */
      const changed = (): void => setHidden(document.hidden);
      document.addEventListener("visibilitychange", changed);
      return /** Releases the visibility listener on unmount. Returns: void. */ () =>
        document.removeEventListener("visibilitychange", changed);
    },
    [],
  );
  useEffect(
    /** Schedules the remaining visible lifetime and preserves elapsed time when interaction pauses it. Returns: timer cleanup when active. */ () => {
      if (!open || duration <= 0 || paused || hidden) return;
      const started = Date.now();
      const timer = window.setTimeout(
        /** Dismisses the current notification after its unpaused lifetime. Returns: void. */ () =>
          expire(),
        remaining.current,
      );
      return /** Cancels the timer and subtracts only elapsed active time. Returns: void. */ () => {
        window.clearTimeout(timer);
        remaining.current = Math.max(0, remaining.current - (Date.now() - started));
      };
    },
    [open, duration, paused, hidden],
  );
}
