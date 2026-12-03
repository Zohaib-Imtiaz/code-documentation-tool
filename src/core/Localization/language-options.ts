import type { LanguageCode } from "core/Localization/Localization.d";

export const LANGUAGE_OPTIONS = [
  { value: "en", label: "English", direction: "ltr" },
  { value: "ur", label: "اردو", direction: "rtl" },
] as const;

/** Normalizes a supported language tag and safely falls back for older or unsupported profiles.
 * @param value Untrusted or absent language preference.
 * @returns A supported language code; English is the compatibility default.
 */
export function normalizeLanguage(value: unknown): LanguageCode {
  return typeof value === "string" && /^ur(?:-|$)/i.test(value) ? "ur" : "en";
}
