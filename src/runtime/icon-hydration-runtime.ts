import { CUSTOM_ICON_ASSET_DIRECTORY } from "core/IconTheme/custom-icon-packs";

import { iconAssetCandidates, type CustomIconMap } from "core/IconTheme/custom-icons";

import { isImagePath } from "core/IconTheme/icon-paths";

import { getFile } from "filesystem/browser-filesystem";

/** Resolves portable image references into owned Blob URLs, deduplicates reads and limits active reads to eight. Missing assets are counted and omitted so preset fallbacks remain available.
 * @param packDirectory Typed packDirectory input.
 * @param map Typed map input.
 * @param urls Typed urls input.
 * @returns Promise of { map: CustomIconMap; missingAssets: number }; rejection follows the stated failure/guard contract.
 * @remarks Awaited work: Promise.all([ ...scalarKeys.map(async (key) => { hydrated[key] = await hydrateValue(map[k….
 */
export async function hydrateIconMap(
  packDirectory: FileSystemDirectoryHandle,
  map: CustomIconMap,
  urls: Set<string>,
): Promise<{ map: CustomIconMap; missingAssets: number }> {
  const cache = new Map<string, Promise<string>>();
  const waiting: Array<() => void> = [];
  let active = 0;
  let missingAssets = 0;

  /** Deduplicates an individual icon-file read and queues it behind the eight-read hydration limit; ownership transfers to the activation request’s URL set.
   * @param path Root-relative node or asset path used by this operation.
   * @returns Promise of string; rejection follows the stated failure/guard contract.
   * @remarks Branches on existing.
   */
  const readAsset = (path: string): Promise<string> => {
    const existing = cache.get(path);
    if (existing) return existing;
    const request = (
      /** Runs the local callback; produces url. No arguments. Returns: Promise<string>. Guards: active >= 8; next. Updates: active. Awaits: new Promise<void>((resolve) => waiting.push(resolve)); getFile(packDirectory, path). */ async () => {
        if (active >= 8)
          await new Promise<void>(
            /** Runs the local callback; produces waiting.push(resolve). Inputs: resolve. Returns: number. */ (
              resolve,
            ) => waiting.push(resolve),
          );
        else active += 1;
        try {
          const file = await getFile(packDirectory, path);
          const url = URL.createObjectURL(file);
          urls.add(url);
          return url;
        } finally {
          const next = waiting.shift();
          if (next) next();
          else active -= 1;
        }
      }
    )();
    cache.set(path, request);
    return request;
  };
  const values = new Map<string, Promise<string | undefined>>();

  /** Preserves glyphs and remote image URLs, or tries portable local asset candidates before falling back when no candidate can be read.
   * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
   * @returns Promise of string | undefined; rejection follows the stated failure/guard contract.
   * @remarks Branches on !value || !isImagePath(value) || /^(?:https?:|data:|blob:)/i.test(value); existing.
   */
  const hydrateValue = (value: string | undefined): Promise<string | undefined> => {
    if (!value || !isImagePath(value) || /^(?:https?:|data:|blob:)/i.test(value))
      return Promise.resolve(value);
    const existing = values.get(value);
    if (existing) return existing;
    const request = (
      /** Runs the local callback; produces await readAsset(normalized.startsWith("icons/") ? normalized : `${CUSTOM_ICON_ASSET_DIRECTORY}/${normalized}`) or undefined. No arguments. Returns: Promise<string | undefined>. Updates: missingAssets. Awaits: readAsset(normalized.startsWith("icons/") ? normalized : `${CUSTOM_ICON_ASSET_DIRECTORY}/…. */ async () => {
        for (const candidate of iconAssetCandidates(value)) {
          try {
            const normalized = candidate.replace(/^\.\//, "");
            return await readAsset(
              normalized.startsWith("icons/")
                ? normalized
                : `${CUSTOM_ICON_ASSET_DIRECTORY}/${normalized}`,
            );
          } catch {
            /* Try the next portable candidate. */
          }
        }
        missingAssets += 1;
        return undefined;
      }
    )();
    values.set(value, request);
    return request;
  };
  const hydrated: CustomIconMap = { ...map };
  const scalarKeys = [
    "folderClosed",
    "folderOpen",
    "folder",
    "folderExpanded",
    "defaultFile",
    "file",
  ] as const;
  const collectionKeys = ["fileNames", "ext", "folderNames", "folderNamesExpanded"] as const;
  await Promise.all([
    ...scalarKeys.map(
      /** Runs the scalarKeys.map; delegates to hydrateValue. Inputs: key. Returns: Promise<void>. Updates: hydrated[key]. Awaits: hydrateValue(map[key]). */ async (
        key,
      ) => {
        hydrated[key] = await hydrateValue(map[key]);
      },
    ),
    ...collectionKeys.map(
      /** Runs the collectionKeys.map; delegates to Promise.all, Object.entries(collection).map, Object.entries, Object.fromEntries, entries.filter. Inputs: key. Returns: Promise<void>. Guards: !collection. Updates: hydrated[key]. Awaits: Promise.all(Object.entries(collection).map(async ([name, value]) => [name, await hydrateV…. */ async (
        key,
      ) => {
        const collection = map[key];
        if (!collection) return;
        const entries = await Promise.all(
          Object.entries(collection).map(
            /** Runs the Object.entries(collection).map; produces [name, await hydrateValue(value)] as const. Inputs: argument1. Returns: Promise<readonly [string, string | undefined]>. Awaits: hydrateValue(value). */ async ([
              name,
              value,
            ]) => [name, await hydrateValue(value)] as const,
          ),
        );
        hydrated[key] = Object.fromEntries(
          entries.filter(
            /** Runs the entries.filter; produces entry[1] !== undefined. Inputs: entry. Returns: entry is readonly [string, string]. */ (
              entry,
            ): entry is readonly [string, string] => entry[1] !== undefined,
          ),
        );
      },
    ),
  ]);
  return { map: hydrated, missingAssets };
}
