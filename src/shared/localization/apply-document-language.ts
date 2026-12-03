import type { LanguageCode } from "core/Localization/Localization.d";

/** Applies semantic document language and direction before publishing a preference change.
 * @param language Supported interface language.
 * @returns No value; server rendering performs no DOM operation.
 */
export function applyDocumentLanguage(language: LanguageCode): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ur" ? "rtl" : "ltr";
}
