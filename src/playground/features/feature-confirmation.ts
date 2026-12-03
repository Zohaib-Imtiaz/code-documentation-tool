import type { FeatureConfirmation } from "playground/features/feature-lab.d";

/** Creates a fixture-owned pending-decision controller without reading React refs during rendering.
 * @returns Commands to request a decision and settle it once. A replacement prompt cancels the previous request.
 */
export function createFeatureConfirmation(): FeatureConfirmation {
  let pending: ((confirmed: boolean) => void) | null = null;
  /** Settles and releases the current request before running its continuation.
   * @param confirmed Whether the user accepted the prompt; cancellation and unmount pass false.
   * @returns No return value. Repeated settlement is harmless.
   */
  const settle = (confirmed: boolean): void => {
    const resolve = pending;
    pending = null;
    resolve?.(confirmed);
  };
  return {
    /** Replaces a pending prompt with a new, independently owned decision.
     * @returns A promise resolved only by settlement or a replacement request.
     */
    request: () => {
      settle(false);
      return new Promise<boolean>(
        /** Retains this request's continuation until a decision arrives. Inputs: resolve. Returns: void. */ (
          resolve,
        ) => {
          pending = resolve;
        },
      );
    },
    settle,
  };
}
