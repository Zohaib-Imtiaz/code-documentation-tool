import { setApplicationState } from "state/application-store";

/** Opens the shared custom-icon-management feature through application UI state.
 * @returns No return value; applies the described interaction or side effect.
 */
export function openCustomIconManager(): void {
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, customIconManagerOpen: true } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({ ...previous, ui: { ...previous.ui, customIconManagerOpen: true } }),
  );
}

/** Closes the custom-icon-management feature without implicitly saving preference drafts.
 * @returns No return value; applies the described interaction or side effect.
 */
export function closeCustomIconManager(): void {
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, customIconManagerOpen: false } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({ ...previous, ui: { ...previous.ui, customIconManagerOpen: false } }),
  );
}
