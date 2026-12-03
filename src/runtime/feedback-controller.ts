import { createActivityLog } from "core/Versions/Versions";
import { applicationStore, setApplicationState } from "state/application-store";

import type { IconName } from "shared/icons/icon-names.d";

let feedbackRequestId = 0;
let confirmResolver: ((confirmed: boolean) => void) | null = null;

/** Appends a dated activity entry attributed to the current user while preserving the existing ordered log.
 * @param message Typed message input.
 * @returns No return value; applies the described interaction or side effect.
 */
export function appendApplicationLog(message: string): void {
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, activity: { ...previous.activity, entries: [...previous.activity.entries, createActivityLog(previous.user.userId, message)], }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      activity: {
        ...previous.activity,
        entries: [...previous.activity.entries, createActivityLog(previous.user.userId, message)],
      },
    }),
  );
}

/** Publishes a recoverable application notice and settles any replaced confirmation as declined so destructive requests cannot remain pending.
 * @param notice Typed notice input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Assignments: confirmResolver, feedbackRequestId.
 */
export function showApplicationNotice(notice: { title: string; message: string }): void {
  confirmResolver?.(false);
  confirmResolver = null;
  feedbackRequestId += 1;
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, feedback: { kind: "notice", ...notice, requestId: feedbackRequestId } }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      ui: { ...previous.ui, feedback: { kind: "notice", ...notice, requestId: feedbackRequestId } },
    }),
  );
}

/** Runs a synchronous or asynchronous event action and reports a current, non-cancellation failure as a notice. Returns success without letting rejected event promises escape into the console.
 * @param title Typed title input.
 * @param action Typed action input.
 * @param isCurrent Freshness predicate evaluated before publishing or committing asynchronous work.
 * @returns Promise of boolean; rejection follows the stated failure/guard contract.
 * @remarks Branches on isCurrent() && !(reason instanceof DOMException && reason.name === "AbortError"). Awaited work: action().
 */
export async function runApplicationAction(
  title: string,
  action: () => void | Promise<unknown>,
  isCurrent: () => boolean = /** Runs the local callback; produces true. No arguments. Returns: true. */ () =>
    true,
): Promise<boolean> {
  try {
    await action();
    return true;
  } catch (reason) {
    if (isCurrent() && !(reason instanceof DOMException && reason.name === "AbortError"))
      showApplicationNotice({
        title,
        message: reason instanceof Error ? reason.message : String(reason),
      });
    return false;
  }
}

/** Replaces the current feedback request with a confirmation and resolves any older confirmation as declined; the returned promise settles through feedback resolution.
 * @param input Validated command input or unknown external data to validate before use.
 * @returns Promise of boolean; rejection follows the stated failure/guard contract.
 * @remarks Assignments: feedbackRequestId.
 */
export function showApplicationConfirm(input: {
  title: string;
  message: string;
  confirmLabel?: string;
  confirmIcon?: IconName;
}): Promise<boolean> {
  confirmResolver?.(false);
  feedbackRequestId += 1;
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, feedback: { kind: "confirm", ...input, requestId: feedbackRequestId } }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      ui: { ...previous.ui, feedback: { kind: "confirm", ...input, requestId: feedbackRequestId } },
    }),
  );
  return new Promise<boolean>(
    /** Runs the local callback; updates confirmResolver. Inputs: resolve. Returns: void; effect only. Updates: confirmResolver. */ (
      resolve,
    ) => {
      confirmResolver = resolve;
    },
  );
}

/** Clears the current feedback and resolves its confirmation exactly once with the caller’s decision.
 * @param confirmed Typed confirmed input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on feedback?.kind === "confirm". Assignments: confirmResolver.
 */
export function resolveApplicationFeedback(confirmed: boolean): void {
  const feedback = applicationStore.getSnapshot().ui.feedback;
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, feedback: null } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({ ...previous, ui: { ...previous.ui, feedback: null } }),
  );
  if (feedback?.kind === "confirm") {
    const resolve = confirmResolver;
    confirmResolver = null;
    resolve?.(confirmed);
  }
}
