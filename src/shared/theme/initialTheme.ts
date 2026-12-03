import { normalizeTheme } from "shared/theme/applyTheme";
import type { ThemeMode } from "shared/theme/applyTheme.d";

/** Reads only the explicitly saved browser profile's theme before React or a lazy-page fallback paints.
 * @returns The saved light/dark theme, or dark when preferences are absent, malformed or storage is unavailable.
 * @remarks Does not persist drafts, restore disk permissions, or load the application runtime.
 */
export function readInitialTheme(): ThemeMode {
  try {
    const userId = localStorage.getItem("directoryVisualizer.activeUser") || "user_default";
    const value: unknown = JSON.parse(localStorage.getItem(`userSettings_${userId}`) || "null");
    return normalizeTheme(
      typeof value === "object" &&
        value !== null &&
        "theme" in value &&
        typeof value.theme === "string"
        ? value.theme
        : null,
    );
  } catch {
    return "dark";
  }
}
