import type { ReactNode } from "react";
import type { LanguageCode } from "core/Localization/Localization.d";

export interface LanguageProviderProps {
  language: LanguageCode;
  children: ReactNode;
}
