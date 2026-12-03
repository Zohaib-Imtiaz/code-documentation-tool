import {
  createTranslator,
  isLanguageReady,
  loadLanguageMessages,
} from "core/Localization/Localization";
import { use, useMemo } from "react";
import { LanguageContext } from "shared/localization/language-context";
import type { LanguageProviderProps } from "shared/localization/LanguageProvider.d";

/** Supplies one stable translator per selected language to UI, including portalled overlays.
 * @param props Supported language and consumer-owned children.
 * @returns The unchanged child tree under a locale context, without layout wrappers.
 */
export default function LanguageProvider({
  language,
  children,
}: LanguageProviderProps): React.ReactElement {
  if (!isLanguageReady(language)) use(loadLanguageMessages(language));
  const value = useMemo(
    /** Rebuilds the small formatter service only when the language changes. Returns: locale-bound functions. */ () =>
      createTranslator(language),
    [language],
  );
  return <LanguageContext value={value}>{children}</LanguageContext>;
}
