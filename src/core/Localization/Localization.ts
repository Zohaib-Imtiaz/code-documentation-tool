import type {
  LanguageCode,
  MessageKey,
  MessageValues,
  TranslationService,
} from "core/Localization/Localization.d";
import type englishCatalog from "languages/en.json";
import englishUrl from "languages/en.json?url";
import urduUrl from "languages/ur.json?url";

/** Reads a bundled message-data asset and rejects unavailable or malformed catalog responses.
 * @param url Build-owned catalog URL, resolved by Vite for the current deployment base.
 * @returns Validated catalog data; downloaded strings are never executed as code or markup.
 */
async function readCatalog(url: string): Promise<typeof englishCatalog> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Language catalog could not be loaded (${response.status}).`);
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new Error("Invalid language catalog.");
  for (const entry of Object.values(data)) {
    if (typeof entry === "string") continue;
    if (
      !entry ||
      typeof entry !== "object" ||
      Array.isArray(entry) ||
      !("other" in entry) ||
      typeof entry.other !== "string" ||
      Object.values(entry).some(
        /** Rejects executable, missing or non-text plural branches. Inputs: branch. Returns: invalid flag. */ (
          branch,
        ) => typeof branch !== "string",
      )
    )
      throw new Error("Invalid language catalog entry.");
  }
  return data as typeof englishCatalog;
}

const english: typeof englishCatalog = import.meta.env.SSR
  ? (await import("languages/en.json")).default
  : await readCatalog(englishUrl);
let urdu: typeof english | undefined;
let urduRequest: Promise<void> | null = null;

/** Reports whether a language catalog is available for synchronous rendering.
 * @param language Requested supported locale.
 * @returns Whether creating its translator requires no network request.
 */
export function isLanguageReady(language: LanguageCode): boolean {
  return language === "en" || Boolean(urdu);
}

/** Deduplicates the optional Urdu catalog request and permits retry after a failed download.
 * @param language Supported locale to prepare before publication.
 * @returns Completion once the catalog is cached for subsequent switches.
 */
export function loadLanguageMessages(language: LanguageCode): Promise<void> {
  if (isLanguageReady(language)) return Promise.resolve();
  if (!urduRequest)
    urduRequest = (
      import.meta.env.SSR
        ? import("languages/ur.json").then(
            /** Reads the catalog directly during server rendering and deterministic tests. Inputs: module. Returns: message data. */ (
              module,
            ) => module.default,
          )
        : readCatalog(urduUrl)
    )
      .then(
        /** Publishes only the complete immutable catalog. Inputs: module. Returns: no value. */ (
          messages,
        ) => {
          urdu = messages;
        },
      )
      .catch(
        /** Releases a failed request so retry can fetch the catalog again. Inputs: reason. Returns: rejection. */ (
          reason: unknown,
        ) => {
          urduRequest = null;
          throw reason;
        },
      );
  return urduRequest;
}

/** Creates a framework-neutral catalog translator with native number, plural and date formatting.
 * @param language Supported interface language; dictionaries never contain executable markup.
 * @returns Translation functions bound to this immutable locale.
 */
export function createTranslator(language: LanguageCode): TranslationService {
  const messages = language === "ur" ? (urdu ?? english) : english;
  const number = new Intl.NumberFormat(language);
  const plurals = new Intl.PluralRules(language);
  /** Formats a catalog entry, falling back to English and retaining unknown placeholders for diagnosis.
   * @param key Stable catalog key.
   * @param values Named plain-text placeholders; numeric values use the active locale.
   * @returns Escaped-by-React plain text without HTML interpretation.
   */
  const t = (key: MessageKey, values: MessageValues = {}): string => {
    const entry = messages[key] ?? english[key];
    const template =
      typeof entry === "string"
        ? entry
        : (entry[plurals.select(Number(values.count)) as keyof typeof entry] ?? entry.other);
    return template.replace(
      /\{([\w]+)\}/g,
      /** Substitutes only explicitly supplied values. Inputs: match and key. Returns: plain-text value. */ (
        match: string,
        name: string,
      ) => {
        const value = values[name];
        return value === undefined
          ? match
          : typeof value === "number"
            ? number.format(value)
            : value;
      },
    );
  };
  const sourceKeys = new Map(
    Object.entries(english)
      .filter(
        /** Selects legacy plain-text entries for presentation-only lookup. Inputs: entry. Returns: whether the entry is plain text. */ ([
          ,
          value,
        ]) => typeof value === "string",
      )
      .map(
        /** Indexes exact English UI labels without rewriting stored data. Inputs: key and text. Returns: source/key pair. */ ([
          key,
          value,
        ]) => [String(value), key as MessageKey],
      ),
  );
  return {
    language,
    t,
    /** Translates known presentation labels while retaining arbitrary user content and unknown errors verbatim. Inputs: message. Returns: display text. */
    source: (message) => {
      const key = sourceKeys.get(message);
      return key ? t(key) : message;
    },
    /** Formats a numeric display value. Inputs: value. Returns: localized number. */
    number: (value) => number.format(value),
    /** Formats a valid date with caller-selected fields; malformed legacy timestamps remain readable. Inputs: value and options. Returns: localized timestamp or original text. */
    date: (value, options) => {
      const date = new Date(value);
      return Number.isNaN(date.getTime())
        ? String(value)
        : new Intl.DateTimeFormat(language, options).format(date);
    },
  };
}
