import type english from "languages/en.json";

export type LanguageCode = "en" | "ur";
export type MessageKey = keyof typeof english;
export type MessageValues = Readonly<Record<string, string | number>>;
export interface TranslationService {
  language: LanguageCode;
  t: (key: MessageKey, values?: MessageValues) => string;
  source: (message: string) => string;
  number: (value: number) => string;
  date: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
}
