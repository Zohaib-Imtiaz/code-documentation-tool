import type { TranslationService } from "core/Localization/Localization.d";
import { useContext } from "react";
import { LanguageContext } from "shared/localization/language-context";

/** Subscribes reusable UI to its nearest locale provider without depending on application state.
 * @returns The locale-bound translation and native-formatting service.
 */
export function useTranslation(): TranslationService {
  return useContext(LanguageContext);
}
