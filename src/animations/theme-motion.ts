let restoreFrame = 0;
let paintFrame = 0;
/** Suspends CSS interpolation during an atomic theme token update, then restores interaction motion after paint.
 * @param root Document element whose theme variables govern the entire application.
 * @returns A commit callback to call after changing all theme selectors; repeated switches cancel earlier cleanup frames.
 * @remarks A style flush before and after the token update prevents existing transitions from retaining old colors.
 */
export function suspendThemeMotion(root: HTMLElement): () => void {
  const view = root.ownerDocument?.defaultView;
  if (view) {
    view.cancelAnimationFrame(restoreFrame);
    view.cancelAnimationFrame(paintFrame);
  }
  root.dataset.themeChanging = "true";
  void root.offsetHeight;
  return /** Commits the new theme styles and restores transition eligibility after a full paint. No arguments. Returns: void. */ () => {
    void root.offsetHeight;
    if (!view) {
      delete root.dataset.themeChanging;
      return;
    }
    paintFrame = view.requestAnimationFrame(
      /** Waits for the new theme paint before removing the temporary motion guard. No arguments. Returns: void. */ () => {
        restoreFrame = view.requestAnimationFrame(
          /** Restores ordinary interaction transitions after the new palette has painted. No arguments. Returns: void. */ () => {
            delete root.dataset.themeChanging;
          },
        );
      },
    );
  };
}
