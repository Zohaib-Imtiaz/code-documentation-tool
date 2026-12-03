import type { ApplicationRoutesProps } from "app/ApplicationRoutes.d";
import type { LanguageCode } from "core/Localization/Localization.d";

export interface ApplicationBootstrapProps extends ApplicationRoutesProps {
  language: LanguageCode;
}
