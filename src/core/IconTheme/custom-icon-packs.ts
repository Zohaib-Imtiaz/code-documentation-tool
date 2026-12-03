import type { CustomIconMap } from "core/IconTheme/custom-icons";
import { extractIconSource, isImagePath } from "core/IconTheme/icon-paths";

export const CUSTOM_ICON_PACK_DIRECTORY = "custom_icon_packs";
export const CUSTOM_ICON_ASSET_DIRECTORY = "icons";
export const ADD_CUSTOM_ICON_PACK = "__add_custom_icon_pack__";

/** Chooses an icon-pack display name from validated mapping metadata or the mapping filename.
 * @param data Typed data input.
 * @param fileName Typed fileName input; defaults to "".
 * @returns string produced by the described calculation or render.
 * @remarks Branches on typeof value === "string" && value.trim().
 */
export function iconPackDisplayName(data: unknown, fileName = ""): string {
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  for (const key of ["name", "displayName", "label", "title"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return fileName.replace(/\.[^.]+$/, "").trim() || "custom-icon-pack";
}

/** Produces a portable safe directory name for a custom icon pack.
 * @param name Typed name input.
 * @returns string produced by the described calculation or render.
 */
export function sanitizePackFolderName(name: string): string {
  return (
    name
      .trim()
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/[. ]+$/g, "")
      .replace(/^\.+/g, "") || "custom-icon-pack"
  );
}

/** Chooses a non-colliding pack directory name from the requested name and existing pack folders.
 * @param name Typed name input.
 * @param usedNames Typed usedNames input.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !used.has(base.toLowerCase()). Assignments: index.
 */
export function uniquePackFolderCandidate(name: string, usedNames: readonly string[]): string {
  const base = sanitizePackFolderName(name);
  const used = new Set(
    usedNames.map(
      /** Runs the usedNames.map; produces value.toLowerCase(). Inputs: value. Returns: string. */ (
        value,
      ) => value.toLowerCase(),
    ),
  );
  if (!used.has(base.toLowerCase())) return base;
  let index = 2;
  while (used.has(`${base}-${index}`.toLowerCase())) index += 1;
  return `${base}-${index}`;
}

/** Converts a local icon asset reference into its portable pack-relative representation.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !source || /^(?:https?:|data:|blob:|file:)/i.test(source) || !isImagePath(source).
 */
export function canonicalizePackAssetReference(value: string): string {
  const source = extractIconSource(value);
  if (!source || /^(?:https?:|data:|blob:|file:)/i.test(source) || !isImagePath(source))
    return source;
  const normalized = source.replaceAll("\\", "/").trim();
  const segments = normalized.split("/").filter(Boolean);
  const iconIndex = segments.findLastIndex(
    /** Runs the segments.findLastIndex callback; produces ["icons", ".icons"].includes(segment.toLowerCase()). Inputs: segment. Returns: boolean. */ (
      segment,
    ) => ["icons", ".icons"].includes(segment.toLowerCase()),
  );
  const relative =
    iconIndex >= 0
      ? segments.slice(iconIndex + 1).join("/")
      : normalized
          .replace(/^[A-Za-z]:\//, "")
          .replace(/^\/+/, "")
          .replace(/^\.\.?\//, "")
          .replace(/^\.icons\//i, "");
  return `./icons/${relative}`;
}

/** Canonicalizes scalar and collection asset paths while retaining user-provided non-path icon values.
 * @param map Typed map input.
 * @returns CustomIconMap produced by the described calculation or render.
 * @remarks Branches on typeof value === "string"; value && typeof value === "object". Assignments: output[key].
 */
export function canonicalizeCustomIconMap(map: CustomIconMap): CustomIconMap {
  const output: CustomIconMap = { ...map };
  for (const key of [
    "folderClosed",
    "folderOpen",
    "folder",
    "folderExpanded",
    "defaultFile",
    "file",
  ] as const) {
    const value = output[key];
    if (typeof value === "string") output[key] = canonicalizePackAssetReference(value);
  }
  for (const key of ["fileNames", "ext", "folderNames", "folderNamesExpanded"] as const) {
    const value = output[key];
    if (value && typeof value === "object")
      output[key] = Object.fromEntries(
        Object.entries(value).map(
          /** Runs the Object.entries(value).map; produces [name, canonicalizePackAssetReference(icon)]. Inputs: argument1. Returns: [string, string]. */ ([
            name,
            icon,
          ]) => [name, canonicalizePackAssetReference(icon)],
        ),
      );
  }
  return output;
}

export type { CustomIconPackManifest } from "core/IconTheme/custom-icon-packs.d";
