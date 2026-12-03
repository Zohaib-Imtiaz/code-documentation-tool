import type { CustomIconMap } from "core/IconTheme/custom-icons.d";
import {
  extractIconSource,
  iconAssetCandidates,
  isImagePath,
  normalizeIconPath,
} from "core/IconTheme/icon-paths";

/** Normalizes supported mapping values into safe icon source strings.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !source || /^(?:https?:|data:|blob:)/i.test(source); (normalized.startsWith("/") || /^[A-Za-z]:\//.test(normalized)) && index >= 0 && index < ….
 */
function sanitizeIconValue(value: string): string {
  const source = extractIconSource(value);
  if (!source || /^(?:https?:|data:|blob:)/i.test(source)) return source;
  const normalized = normalizeIconPath(source);
  const segments = normalized.split("/").filter(Boolean);
  const index = segments.findLastIndex(
    /** Runs the segments.findLastIndex callback; produces ["icons", ".icons"].includes(segment.toLowerCase()). Inputs: segment. Returns: boolean. */ (
      segment,
    ) => ["icons", ".icons"].includes(segment.toLowerCase()),
  );
  if (
    (normalized.startsWith("/") || /^[A-Za-z]:\//.test(normalized)) &&
    index >= 0 &&
    index < segments.length - 1
  ) {
    return `./icons/${segments.slice(index + 1).join("/")}`;
  }
  return source;
}

/** Normalizes supported mapping fields and collections into the application’s typed custom-icon representation.
 * @param iconMap Typed iconMap input.
 * @returns CustomIconMap produced by the described calculation or render.
 * @remarks Branches on typeof normalized[key] === "string"; collection && typeof collection === "object". Assignments: normalized[key].
 */
export function normalizeCustomIconMap(iconMap: CustomIconMap): CustomIconMap {
  const normalized: CustomIconMap = { ...iconMap };
  for (const key of [
    "folderClosed",
    "folderOpen",
    "folder",
    "folderExpanded",
    "defaultFile",
    "file",
  ] as const) {
    if (typeof normalized[key] === "string")
      normalized[key] = sanitizeIconValue(normalized[key] as string);
  }
  for (const key of ["fileNames", "ext", "folderNames", "folderNamesExpanded"] as const) {
    const collection = normalized[key];
    if (collection && typeof collection === "object") {
      normalized[key] = Object.fromEntries(
        Object.entries(collection).map(
          /** Runs the Object.entries(collection).map; produces [name.toLowerCase(), sanitizeIconValue(value)]. Inputs: argument1. Returns: [string, string]. */ ([
            name,
            value,
          ]) => [name.toLowerCase(), sanitizeIconValue(value)],
        ),
      );
    }
  }
  return normalized;
}

/** Accepts supported custom-theme formats and adapts them into the canonical icon map.
 * @param input Validated command input or unknown external data to validate before use.
 * @returns CustomIconMap produced by the described calculation or render.
 * @remarks Branches on !input || typeof input !== "object"; !data.iconDefinitions.
 */
export function processCustomIconTheme(input: unknown): CustomIconMap {
  if (!input || typeof input !== "object") return {};
  const data = input as Record<string, unknown>;
  if (!data.iconDefinitions) return normalizeCustomIconMap(data as CustomIconMap);
  const definitions = data.iconDefinitions as Record<
    string,
    string | { iconPath?: string; fontCharacter?: string }
  >;

  /** Implements resolve within core/IconTheme/custom-icons; produces undefined or definition.
   * @param key Typed key input.
   * @returns string | undefined produced by the described calculation or render.
   * @remarks Branches on typeof key !== "string"; typeof definition === "string"; definition?.iconPath.
   */
  const resolve = (key: unknown): string | undefined => {
    if (typeof key !== "string") return undefined;
    const definition = definitions[key];
    if (typeof definition === "string") return definition;
    if (definition?.iconPath) return definition.iconPath;
    return definition?.fontCharacter;
  };

  /** Implements mapCollection within core/IconTheme/custom-icons; produces {} or Object.fromEntries(Object.entries(value as Record<string, unknown>) .map(([name, key]) => [name.toLowerCase(), resolve(key)]) .filter((entry): entry is [string….
   * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
   * @returns Record<string, string> produced by the described calculation or render.
   * @remarks Branches on !value || typeof value !== "object".
   */
  const mapCollection = (value: unknown): Record<string, string> => {
    if (!value || typeof value !== "object") return {};
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .map(
          /** Runs the Object.entries(value as Record<string, unknown>) .map; produces [name.toLowerCase(), resolve(key)]. Inputs: argument1. Returns: (string | undefined)[]. */ ([
            name,
            key,
          ]) => [name.toLowerCase(), resolve(key)],
        )
        .filter(
          /** Runs the Object.entries(value as Record<string, unknown>) .map(([name, key]) => [name.toLowerCase(), resolve(key)]) .filter; produces Boolean(entry[1]). Inputs: entry. Returns: entry is [string, string]. */ (
            entry,
          ): entry is [string, string] => Boolean(entry[1]),
        ),
    );
  };
  return normalizeCustomIconMap({
    folderClosed: resolve(data.folder),
    folderOpen: resolve(data.folderExpanded),
    defaultFile: resolve(data.file),
    fileNames: mapCollection(data.fileNames),
    ext: mapCollection(data.fileExtensions),
    folderNames: mapCollection(data.folderNames),
    folderNamesExpanded: mapCollection(data.folderNamesExpanded),
  });
}

/** Reports whether a custom mapping references local image assets that need workspace hydration.
 * @param map Typed map input.
 * @returns boolean produced by the described calculation or render.
 */
export function hasLocalIconAssets(map: CustomIconMap): boolean {
  return Object.values(map)
    .flatMap(
      /** Runs the Object.values(map).flatMap callback; produces typeof value === "string" ? [value] : Object.values(value ?? {}). Inputs: value. Returns: string[]. */ (
        value,
      ) => (typeof value === "string" ? [value] : Object.values(value ?? {})),
    )
    .some(
      /** Runs the Object.values(map).flatMap((value) => typeof value === "string" ? [value] : Object.values(value ?? {})) .some; produces !/^(?:https?:|data:|blob:)/i.test(extractIconSource(value)) && isImagePath(value). Inputs: value. Returns: boolean. */ (
        value,
      ) => !/^(?:https?:|data:|blob:)/i.test(extractIconSource(value)) && isImagePath(value),
    );
}

export { iconAssetCandidates };

export type { CustomIconMap } from "core/IconTheme/custom-icons.d";
