import type { CustomIconMap } from "core/IconTheme/custom-icons";
import { MAX_WORKSPACE_JSON_BYTES } from "core/Workspace/Workspace.validation";
import { isMissingFile } from "filesystem/browser-filesystem";
import { writeTextTransaction } from "filesystem/text-transaction";
import type {
  SavedUserProfile,
  UserProfileLoadResult,
  UserProfileServiceOptions,
} from "user/profile-service.d";
import type { UserSettings } from "user/settings-types";
import {
  buildPersistableUserSettings,
  createDefaultUserSettings,
  mergeUserSettings,
  sanitizeUserId,
} from "user/settings-types";

/** Preserves a custom mapping when no caller-specific normalizer was configured.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns CustomIconMap produced by the described calculation or render.
 */
const DEFAULT_NORMALIZER = (value: CustomIconMap): CustomIconMap => value;

export class UserProfileService {
  private readonly getVersionsDirectory: UserProfileServiceOptions["getVersionsDirectory"];
  private readonly normalizeCustomIconMap: (value: CustomIconMap) => CustomIconMap;

  /** Constructs UserProfileService and initializes its owned resources and collaborators; construction does not imply automatic persistence.
   * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
   * @returns UserProfileService produced by the described calculation or render.
   * @remarks Assignments: this.getVersionsDirectory, this.normalizeCustomIconMap.
   */
  public constructor(options: UserProfileServiceOptions) {
    this.getVersionsDirectory = options.getVersionsDirectory;
    this.normalizeCustomIconMap = options.normalizeCustomIconMap ?? DEFAULT_NORMALIZER;
  }

  /** Builds portable profile bytes and saves to the captured workspace before browser storage. Uses rollback on either target failure; freshness predicates prevent superseded commits.
   * @param settings Active user preference values; persistence occurs only through explicit save.
   * @param isCurrent Freshness predicate evaluated before publishing or committing asynchronous work.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on versionsDirectory. Awaited work: writeTextTransaction(versionsDirectory, [{ path: `user_${persistable.userId}_settings.jso….
   */
  public async save(
    settings: UserSettings,
    isCurrent: () => boolean = /** Runs the local callback; produces true. No arguments. Returns: true. */ () =>
      true,
  ): Promise<void> {
    const persistable = buildPersistableUserSettings(settings, this.normalizeCustomIconMap);
    const versionsDirectory = this.getVersionsDirectory();

    /** Implements commit within user/profile-service; delegates to isCurrent, localStorage.setItem, JSON.stringify.
     * @returns No return value; applies the described interaction or side effect.
     * @remarks Branches on !isCurrent().
     * @throws new DOMException("Settings save superseded", "AbortError")
     */
    const commit = (): void => {
      if (!isCurrent()) throw new DOMException("Settings save superseded", "AbortError");
      localStorage.setItem(`userSettings_${persistable.userId}`, JSON.stringify(persistable));
    };
    if (versionsDirectory)
      await writeTextTransaction(
        versionsDirectory,
        [
          {
            path: `user_${persistable.userId}_settings.json`,
            text: JSON.stringify(persistable, null, 2),
          },
        ],
        { isCurrent, commit },
      );
    else commit();
  }

  /** Loads the requested user from disk, then browser storage, then that user’s own defaults. Non-missing access/parse failures are returned as recovery warnings instead of disappearing silently.
   * @param current Typed current input.
   * @param requestedUserId Typed requestedUserId input.
   * @returns Promise of UserProfileLoadResult; rejection follows the stated failure/guard contract.
   * @remarks Branches on versionsDirectory; !isMissingFile(reason); stored. Awaited work: versionsDirectory.getFileHandle(`user_${userId}_settings.json`); handle.getFile(); file.text(). Assignments: warning.
   */
  public async load(
    current: UserSettings,
    requestedUserId: string,
  ): Promise<UserProfileLoadResult> {
    const userId = sanitizeUserId(requestedUserId);
    const versionsDirectory = this.getVersionsDirectory();
    let warning = "";
    let diskStatus: SavedUserProfile["diskStatus"] = versionsDirectory ? "missing" : "unavailable";

    if (versionsDirectory) {
      try {
        const handle = await versionsDirectory.getFileHandle(`user_${userId}_settings.json`);
        const file = await handle.getFile();
        if (file.size > MAX_WORKSPACE_JSON_BYTES)
          throw new Error("User preferences exceed the 32 MiB JSON limit.");
        const parsed: unknown = JSON.parse(await file.text());
        const settings = normalizeLoadedSettings(
          current,
          parsed,
          userId,
          this.normalizeCustomIconMap,
        );
        return {
          settings,
          loadedFrom: "disk",
          savedProfile: { source: "disk", settings, diskStatus: "saved", diskSettings: settings },
        };
      } catch (reason) {
        if (!isMissingFile(reason)) {
          diskStatus = "error";
          warning = `Workspace preferences could not be loaded: ${getErrorMessage(reason)}. Using browser preferences or defaults.`;
        }
      }
    }

    try {
      const stored = localStorage.getItem(`userSettings_${userId}`);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        const settings = normalizeLoadedSettings(
          current,
          parsed,
          userId,
          this.normalizeCustomIconMap,
        );
        return {
          settings,
          loadedFrom: "browser storage",
          savedProfile: { source: "browser storage", settings, diskStatus, diskSettings: null },
          warning,
        };
      }
    } catch (reason) {
      warning =
        `${warning} Browser preferences could not be loaded: ${getErrorMessage(reason)}. Using defaults.`.trim();
    }

    return {
      settings: createDefaultUserSettings(userId),
      loadedFrom: "defaults",
      savedProfile: { source: "defaults", settings: null, diskStatus, diskSettings: null },
      warning,
    };
  }
}

/** Loads profile fields over that user’s own defaults, avoiding inheritance from another active profile, rejects malformed field types/themes/maps, and normalizes custom mappings.
 * @throws Error when an external profile has an invalid shape or preference field.
 * @param _current Typed _current input.
 * @param incoming Typed incoming input.
 * @param userId Typed userId input.
 * @param normalizeCustomIconMap Typed normalizeCustomIconMap input.
 * @returns UserSettings produced by the described calculation or render.
 */
function normalizeLoadedSettings(
  _current: UserSettings,
  incoming: unknown,
  userId: string,
  normalizeCustomIconMap: (value: CustomIconMap) => CustomIconMap,
): UserSettings {
  if (!isRecord(incoming)) throw new Error("Invalid user preferences: expected an object.");
  const object = incoming;
  for (const key of [
    "language",
    "theme",
    "iconTheme",
    "customIconBasePath",
    "customIconPackId",
    "customIconPackName",
    "customIconPackNickname",
    "customIconPackMappingFile",
  ]) {
    if (object[key] !== undefined && typeof object[key] !== "string")
      throw new Error(`Invalid user preference '${key}'.`);
  }
  if (object.theme !== undefined && object.theme !== "dark" && object.theme !== "light")
    throw new Error("Invalid interface theme.");
  if (object.confirmRuleDeletion !== undefined && typeof object.confirmRuleDeletion !== "boolean")
    throw new Error("Invalid rule-deletion confirmation preference.");
  if (object.customIconMap !== undefined && !isRecord(object.customIconMap))
    throw new Error("Invalid custom icon map in user preferences.");
  const merged = mergeUserSettings(createDefaultUserSettings(userId), { ...object, userId });
  return {
    ...merged,
    userId,
    customIconMap: normalizeCustomIconMap(merged.customIconMap),
  };
}

/** Narrows an unknown value to a non-null, non-array object before inspecting its configuration fields.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is Record<string, unknown> produced by the described calculation or render.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Converts an unknown caught reason into a displayable error message without assuming it is an Error instance.
 * @param error Typed error input.
 * @returns string produced by the described calculation or render.
 */
function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export type {
  SavedUserProfile,
  UserProfileLoadResult,
  UserProfileLoadSource,
  UserProfileServiceOptions,
} from "user/profile-service.d";
