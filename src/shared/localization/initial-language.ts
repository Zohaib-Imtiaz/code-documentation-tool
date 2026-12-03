import { normalizeLanguage } from "core/Localization/language-options";
import type { LanguageCode } from "core/Localization/Localization.d";

/** Reads only the remembered user's saved language before first paint; malformed or inaccessible storage uses English.
 * @returns A supported locale without writing preferences or promoting an unsaved draft.
 */
export function readInitialLanguage(): LanguageCode {
  try {
    const userId = localStorage.getItem("directoryVisualizer.activeUser") || "user_default";
    const value: unknown = JSON.parse(localStorage.getItem(`userSettings_${userId}`) || "null");
    return normalizeLanguage(
      value && typeof value === "object" && "language" in value ? value.language : undefined,
    );
  } catch {
    return "en";
  }
}
