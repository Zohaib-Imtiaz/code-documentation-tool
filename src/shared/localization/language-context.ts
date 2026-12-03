import { createTranslator } from "core/Localization/Localization";
import type { TranslationService } from "core/Localization/Localization.d";
import { createContext } from "react";

export const LanguageContext = createContext<TranslationService>(createTranslator("en"));
