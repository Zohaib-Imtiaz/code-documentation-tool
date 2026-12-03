/** Resolves horizontal navigation in the logical reading direction without altering other keys.
 * @param key Native keyboard key; shortcuts and printable text retain their identity.
 * @param language Applied interface language for the current component provider.
 * @returns The corresponding logical tree-navigation key.
 */
export function directionalNavigationKey(key: string, language: string): string {
  if (language !== "ur") return key;
  return key === "ArrowLeft" ? "ArrowRight" : key === "ArrowRight" ? "ArrowLeft" : key;
}

/** Converts pointer movement into a logical inline-size change for a leading resizable pane.
 * @param delta Physical horizontal movement in CSS pixels.
 * @param language Applied interface language of the owning provider.
 * @returns Width growth or shrinkage consistent with the pane's reading direction.
 */
export function directionalInlineDelta(delta: number, language: string): number {
  return language === "ur" ? -delta : delta;
}
