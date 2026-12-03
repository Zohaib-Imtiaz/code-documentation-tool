import type { LanguageCode } from "core/Localization/Localization.d";
export interface PageLoadingProps {
  scope: string;
  language?: LanguageCode;
  failed?: boolean;
}
