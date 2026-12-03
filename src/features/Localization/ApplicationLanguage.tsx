import { normalizeLanguage } from "core/Localization/language-options";
import type { ApplicationLanguageProps } from "features/Localization/ApplicationLanguage.d";
import { useLayoutEffect } from "react";
import { applyDocumentLanguage } from "shared/localization/apply-document-language";
import LanguageProvider from "shared/localization/LanguageProvider";
import { useApplicationSelector } from "state/react-store";

/** Connects an owned application or fixture store to the reusable language provider.
 * @param props Application-owned UI children.
 * @returns UI subscribed to that store's applied language preference.
 */
export default function ApplicationLanguage({
  children,
  synchronizeDocument = false,
}: ApplicationLanguageProps): React.ReactElement {
  const language = useApplicationSelector(
    /** Reads only the applied language without subscribing to unrelated changes. Inputs: state. Returns: supported locale. */ (
      state,
    ) => normalizeLanguage(state.user.settings.language),
  );
  useLayoutEffect(
    /** Keeps document semantics aligned after profile restoration and workspace rollback. Returns: no value; fixtures leave the surrounding document untouched. */ () => {
      if (synchronizeDocument) applyDocumentLanguage(language);
    },
    [language, synchronizeDocument],
  );
  return <LanguageProvider language={language}>{children}</LanguageProvider>;
}
