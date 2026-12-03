import {
  ADD_CUSTOM_ICON_PACK,
  canonicalizeCustomIconMap,
  CUSTOM_ICON_ASSET_DIRECTORY,
  CUSTOM_ICON_PACK_DIRECTORY,
  iconPackDisplayName,
  sanitizePackFolderName,
  uniquePackFolderCandidate,
  type CustomIconPackManifest,
} from "core/IconTheme/custom-icon-packs";
import { processCustomIconTheme, type CustomIconMap } from "core/IconTheme/custom-icons";
import {
  isRecord,
  isSafeFileName,
  MAX_WORKSPACE_JSON_BYTES,
} from "core/Workspace/Workspace.validation";
import {
  copyDirectory,
  getConnectedVersionsDirectory,
  getConnectionRevision,
  getDirectory,
  pickDirectory,
  readTextFile,
  writeTextFile,
} from "filesystem/browser-filesystem";
import type {
  CustomIconPackSummary,
  DirectoryWithValues,
  IconActivationOptions,
  SaveCustomIconPackInput,
} from "runtime/custom-icon-runtime.d";
import { appendApplicationLog } from "runtime/feedback-controller";
import { hydrateIconMap } from "runtime/icon-hydration-runtime";
import { publishUserSettings } from "runtime/settings-runtime";
import { applicationStore, setApplicationState } from "state/application-store";

const objectUrls = new Set<string>();
let activationGeneration = 0;
let packSaveTail: Promise<unknown> = Promise.resolve();

/** Revokes all URLs owned by the active custom icon pack and clears the ownership set to release browser resources.
 * @returns No return value; applies the described interaction or side effect.
 */
function releaseObjectUrls(): void {
  objectUrls.forEach(
    /** Runs the objectUrls.forEach; produces URL.revokeObjectURL(url). Inputs: url. Returns: void; effect only. */ (
      url,
    ) => URL.revokeObjectURL(url),
  );
  objectUrls.clear();
}

/** Resolves the custom-icon-pack directory beneath the current workspace; an unbound workspace rejects before pack management.
 * @returns Promise of FileSystemDirectoryHandle; rejection follows the stated failure/guard contract.
 * @remarks Branches on !versions.
 * @throws new Error("Connect a workspace before managing custom icon packs.")
 */
async function packRoot(): Promise<FileSystemDirectoryHandle> {
  const versions = getConnectedVersionsDirectory();
  if (!versions) throw new Error("Connect a workspace before managing custom icon packs.");
  return versions.getDirectoryHandle(CUSTOM_ICON_PACK_DIRECTORY, { create: true });
}

/** Opens a read-only directory picker for source icon assets without changing the connected workspace.
 * @returns Promise of FileSystemDirectoryHandle; rejection follows the stated failure/guard contract.
 */
export async function chooseCustomIconAssetDirectory(): Promise<FileSystemDirectoryHandle> {
  return pickDirectory("read");
}

/** Enumerates completed icon packs, excludes invalid or incomplete manifests and sorts available packs by their display labels.
 * @returns Promise of CustomIconPackSummary[]; rejection follows the stated failure/guard contract.
 * @remarks Branches on entry.kind !== "directory"; manifest.id !== entry.name || !isSafeFileName(manifest.mappingFile) || typeof manifest.na…. Awaited work: packRoot(); readTextFile(entry, "pack-manifest.json").
 */
export async function listCustomIconPacks(): Promise<CustomIconPackSummary[]> {
  const root = await packRoot();
  const packs: CustomIconPackSummary[] = [];
  for await (const entry of (root as DirectoryWithValues).values()) {
    if (entry.kind !== "directory") continue;
    try {
      const manifest = JSON.parse(
        await readTextFile(entry, "pack-manifest.json"),
      ) as CustomIconPackManifest;
      if (
        manifest.id !== entry.name ||
        !isSafeFileName(manifest.mappingFile) ||
        typeof manifest.name !== "string" ||
        typeof manifest.nickname !== "string" ||
        (manifest.status !== undefined && manifest.status !== "ready")
      )
        continue;
      packs.push({
        ...manifest,
        id: entry.name,
        label: manifest.nickname || manifest.name || entry.name,
      });
    } catch {
      /* A directory without a valid completion manifest is not an available pack. */
    }
  }
  return packs.sort(
    /** Runs the packs.sort; produces left.label.localeCompare(right.label). Inputs: left, right. Returns: number. */ (
      left,
      right,
    ) => left.label.localeCompare(right.label),
  );
}

/** Validates and hydrates a completed pack against workspace, user and activation generations. Publishes a session preference draft without saving the profile; stale or failed requests revoke their newly created URLs.
 * @param packId Saved custom-icon directory identifier in the current workspace.
 * @param argument2 Typed IconActivationOptions fields; defaults are specified in the destructured signature.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on manifest.id !== packId || !isSafeFileName(manifest.mappingFile) || (manifest.status !== u…; !isCurrent(); generation === activationGeneration && revision === getConnectionRevision() && current.us…. Awaited work: packRoot(); root.getDirectoryHandle(sanitizePackFolderName(packId)); readTextFile(directory, "pack-manifest.json"); readTextFile(directory, mappingFile). Assignments: manifest.
 * @throws reason
 */
export async function activateCustomIconPack(
  packId: string,
  { source = "selection" }: IconActivationOptions = {},
): Promise<void> {
  const generation = ++activationGeneration;
  const revision = getConnectionRevision();
  const current = applicationStore.getSnapshot().user.settings;

  /** Implements isCurrent within runtime/custom-icon-runtime; produces generation === activationGeneration && revision === getConnectionRevision() && (source === "selection" ? current === latest : current.userId === latest.userId ….
   * @returns boolean produced by the described calculation or render.
   */
  const isCurrent = (): boolean => {
    const latest = applicationStore.getSnapshot().user.settings;
    return (
      generation === activationGeneration &&
      revision === getConnectionRevision() &&
      (source === "selection"
        ? current === latest
        : current.userId === latest.userId &&
          current.iconTheme === latest.iconTheme &&
          current.customIconPackId === latest.customIconPackId)
    );
  };
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, iconHydration: { status: "loading", packId, message: "Loading custom icons…", missingAssets: 0 } } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      ui: {
        ...previous.ui,
        iconHydration: {
          status: "loading",
          packId,
          message: "Loading custom icons…",
          missingAssets: 0,
        },
      },
    }),
  );
  const urls = new Set<string>();
  try {
    const root = await packRoot();
    const directory = await root.getDirectoryHandle(sanitizePackFolderName(packId));
    let manifest: CustomIconPackManifest;
    try {
      manifest = JSON.parse(
        await readTextFile(directory, "pack-manifest.json"),
      ) as CustomIconPackManifest;
    } catch {
      throw new Error("This icon pack has no valid completion manifest. It was not activated.");
    }
    if (
      manifest.id !== packId ||
      !isSafeFileName(manifest.mappingFile) ||
      (manifest.status !== undefined && manifest.status !== "ready")
    )
      throw new Error("Invalid icon pack manifest.");
    const mappingFile = manifest.mappingFile || "theme.json";
    const raw: unknown = JSON.parse(await readTextFile(directory, mappingFile));
    const hydrated = await hydrateIconMap(directory, validateIconMap(raw), urls);
    if (!isCurrent()) throw new DOMException("Icon activation superseded", "AbortError");
    const next = {
      ...applicationStore.getSnapshot().user.settings,
      iconTheme: "custom",
      customIconMap: hydrated.map,
      customIconPackId: packId,
      customIconPackName: manifest.name,
      customIconPackNickname: manifest.nickname,
      customIconPackMappingFile: mappingFile,
      customIconBasePath: `./project_versions/${CUSTOM_ICON_PACK_DIRECTORY}/${packId}/${CUSTOM_ICON_ASSET_DIRECTORY}/`,
    };
    publishUserSettings(next);
    releaseObjectUrls();
    urls.forEach(
      /** Runs the urls.forEach; produces objectUrls.add(url). Inputs: url. Returns: Set<string>. */ (
        url,
      ) => objectUrls.add(url),
    );
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, iconHydration: { status: "ready", packId, message: hydrated.missingAssets ? `${hydrated.missingAssets} custom icon assets…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        ui: {
          ...previous.ui,
          iconHydration: {
            status: "ready",
            packId,
            message: hydrated.missingAssets
              ? `${hydrated.missingAssets} custom icon assets unavailable; using preset fallbacks.`
              : "Custom icons ready",
            missingAssets: hydrated.missingAssets,
          },
        },
      }),
    );
  } catch (reason) {
    urls.forEach(
      /** Runs the urls.forEach; produces URL.revokeObjectURL(url). Inputs: url. Returns: void; effect only. */ (
        url,
      ) => URL.revokeObjectURL(url),
    );
    if (
      generation === activationGeneration &&
      revision === getConnectionRevision() &&
      current.userId === applicationStore.getSnapshot().user.userId
    ) {
      const aborted = reason instanceof DOMException && reason.name === "AbortError";
      setApplicationState(
        /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, iconHydration: { status: aborted ? "idle" : "error", packId, message: aborted ? "" : "Custom icons could not be loaded", …; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
          previous,
        ) => ({
          ...previous,
          ui: {
            ...previous.ui,
            iconHydration: {
              status: aborted ? "idle" : "error",
              packId,
              message: aborted ? "" : "Custom icons could not be loaded",
              missingAssets: 0,
            },
          },
        }),
      );
    }
    throw reason;
  }
}

/** Deletes the explicitly confirmed pack from the captured workspace; deleting the active pack switches its draft to Lucide and releases the pack’s URLs. Preference persistence still requires Save User Settings.
 * @param packId Saved custom-icon directory identifier in the current workspace.
 * @param revision Captured workspace generation; mismatched generations must not publish results.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on revision !== getConnectionRevision(); !id || id === ADD_CUSTOM_ICON_PACK; current.customIconPackId === id. Awaited work: packRoot(); root.removeEntry(sanitizePackFolderName(id), { recursive: true }). Assignments: activationGeneration.
 * @throws new Error("Workspace changed while icon deletion was confirmed. Review and try again."); new Error("Select a saved custom icon pack to delete."); new Error("Workspace changed during icon deletion.")
 */
export async function deleteCustomIconPack(
  packId: string,
  revision = getConnectionRevision(),
): Promise<void> {
  if (revision !== getConnectionRevision())
    throw new Error("Workspace changed while icon deletion was confirmed. Review and try again.");
  const id = packId.trim();
  if (!id || id === ADD_CUSTOM_ICON_PACK)
    throw new Error("Select a saved custom icon pack to delete.");
  const root = await packRoot();
  if (revision !== getConnectionRevision())
    throw new Error("Workspace changed during icon deletion.");
  await root.removeEntry(sanitizePackFolderName(id), { recursive: true });
  if (revision !== getConnectionRevision()) return;
  activationGeneration += 1;

  const current = applicationStore.getSnapshot().user.settings;
  if (current.customIconPackId === id) {
    releaseObjectUrls();
    publishUserSettings({
      ...current,
      iconTheme: "lucide",
      customIconMap: {},
      customIconBasePath: "",
      customIconPackId: "",
      customIconPackName: "",
      customIconPackNickname: "",
      customIconPackMappingFile: "",
    });
  }
  appendApplicationLog(`Deleted custom icon pack '${id}'.`);
}

/** Restores assets for the active saved pack when a writable workspace is connected; restoration never writes user preferences.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on settings.iconTheme === "custom" && settings.customIconPackId && getConnectedVersionsDirec…. Awaited work: activateCustomIconPack(settings.customIconPackId, { source: "restore" }).
 */
export async function ensureActiveCustomIconPack(): Promise<void> {
  const settings = applicationStore.getSnapshot().user.settings;
  if (
    settings.iconTheme === "custom" &&
    settings.customIconPackId &&
    getConnectedVersionsDirectory()
  ) {
    await activateCustomIconPack(settings.customIconPackId, { source: "restore" });
  }
}

/** Serializes explicit pack creation requests and captures the workspace revision before queued copying begins.
 * @param input Validated command input or unknown external data to validate before use.
 * @returns Promise of string; rejection follows the stated failure/guard contract.
 * @remarks Assignments: packSaveTail.
 */
export function saveCustomIconPack(input: SaveCustomIconPackInput): Promise<string> {
  const revision = getConnectionRevision();
  const save = packSaveTail.then(
    /** Runs the promise then continuation; produces copyAndActivatePack(input, revision). No arguments. Returns: Promise<string>. */ () =>
      copyAndActivatePack(input, revision),
  );
  packSaveTail = save.catch(
    /** Runs the promise catch continuation; produces undefined. No arguments. Returns: undefined. */ () =>
      undefined,
  );
  return save;
}

/** Validates an unknown mapping object and normalizes supported icon fields while rejecting non-string icon collections.
 * @param raw Typed raw input.
 * @returns CustomIconMap produced by the described calculation or render.
 * @remarks Branches on !isRecord(raw); typeof value === "string" || value === undefined; !isRecord(value) || !Object.values(value).every((icon) => typeof icon === "string").
 * @throws new Error("Icon mapping must be a JSON object."); new Error("Icon mappings must contain strings or string collections.")
 */
function validateIconMap(raw: unknown): CustomIconMap {
  if (!isRecord(raw)) throw new Error("Icon mapping must be a JSON object.");
  const map = processCustomIconTheme(raw);
  for (const value of Object.values(map)) {
    if (typeof value === "string" || value === undefined) continue;
    if (
      !isRecord(value) ||
      !Object.values(value).every(
        /** Runs the Object.values(value).every; produces typeof icon === "string". Inputs: icon. Returns: boolean. */ (
          icon,
        ) => typeof icon === "string",
      )
    )
      throw new Error("Icon mappings must contain strings or string collections.");
  }
  return map;
}

/** Creates a unique pack, copies actual assets with progress and writes its completion manifest last. Applies it as a draft only while the captured selection is current; otherwise the completed pack remains available. An unfinished pack is removed on failure, or explicitly reported as unavailable if cleanup fails.
 * @param input Validated command input or unknown external data to validate before use.
 * @param revision Captured workspace generation; mismatched generations must not publish results.
 * @returns Promise of string; rejection follows the stated failure/guard contract.
 * @remarks Branches on input.mappingFile.size > MAX_WORKSPACE_JSON_BYTES; input.assetDirectory; !ready. Awaited work: input.mappingFile.text(); packRoot(); root.getDirectoryHandle(id, { create: true }); writeTextFile(directory, "theme.json", JSON.stringify(canonicalMap, null, 2)). Assignments: ready.
 * @throws new Error("Icon mapping exceeds the 32 MiB JSON limit."); new Error("Icon copy failed and its incomplete directory could not be removed. It remains unavailable; remove it from disk before retrying.", { cause: reason }); reason
 */
async function copyAndActivatePack(
  input: SaveCustomIconPackInput,
  revision: number,
): Promise<string> {
  /** Implements check within runtime/custom-icon-runtime; delegates to input.signal?.throwIfAborted, getConnectionRevision.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on revision !== getConnectionRevision().
   * @throws new DOMException("Workspace changed", "AbortError")
   */
  const check = (): void => {
    input.signal?.throwIfAborted();
    if (revision !== getConnectionRevision())
      throw new DOMException("Workspace changed", "AbortError");
  };
  check();
  input.onProgress?.({ phase: "preparing" });
  if (input.mappingFile.size > MAX_WORKSPACE_JSON_BYTES)
    throw new Error("Icon mapping exceeds the 32 MiB JSON limit.");
  const rawText = await input.mappingFile.text();
  check();
  const raw: unknown = JSON.parse(rawText);
  const name = iconPackDisplayName(raw, input.mappingFile.name);
  const root = await packRoot();
  check();
  const existing: string[] = [];
  for await (const entry of (root as DirectoryWithValues).values()) existing.push(entry.name);
  check();
  const id = uniquePackFolderCandidate(input.nickname || name, existing);
  const canonicalMap = canonicalizeCustomIconMap(validateIconMap(raw));
  const directory = await root.getDirectoryHandle(id, { create: true });
  let ready = false;
  try {
    check();
    await writeTextFile(directory, "theme.json", JSON.stringify(canonicalMap, null, 2));
    const manifest: CustomIconPackManifest = {
      id,
      name,
      nickname: input.nickname.trim(),
      mappingFile: "theme.json",
      createdAt: new Date().toISOString(),
      status: "ready",
    };
    if (input.assetDirectory) {
      input.onProgress?.({ phase: "scanning" });
      const assets = await getDirectory(directory, CUSTOM_ICON_ASSET_DIRECTORY, { create: true });
      await copyDirectory(input.assetDirectory, assets, {
        signal: input.signal,
        /** Implements onProgress within runtime/custom-icon-runtime; produces input.onProgress?.({ phase: "copying", copy }). Inputs: copy. Returns: void | undefined. */ onProgress:
          (copy) => input.onProgress?.({ phase: "copying", copy }),
      });
    }
    check();
    await writeTextFile(directory, "pack-manifest.json", JSON.stringify(manifest, null, 2));
    check();
    ready = true;
    if (input.shouldActivate?.() !== false) {
      input.onProgress?.({ phase: "activating" });
      try {
        await activateCustomIconPack(id, { source: "copy" });
      } catch (reason) {
        check();
        if (!(
          reason instanceof DOMException &&
          reason.name === "AbortError" &&
          input.shouldActivate?.() === false
        ))
          throw reason;
      }
    }
    return id;
  } catch (reason) {
    if (!ready) {
      try {
        await root.removeEntry(id, { recursive: true });
      } catch {
        throw new Error(
          "Icon copy failed and its incomplete directory could not be removed. It remains unavailable; remove it from disk before retrying.",
          { cause: reason },
        );
      }
    }
    throw reason;
  }
}

export { ADD_CUSTOM_ICON_PACK };

export type {
  CustomIconPackProgress,
  CustomIconPackSummary,
  IconActivationOptions,
  SaveCustomIconPackInput,
} from "runtime/custom-icon-runtime.d";
