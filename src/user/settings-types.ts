import type { CustomIconMap } from "core/IconTheme/custom-icons";
import { normalizeLanguage } from "core/Localization/language-options";
import type { UserSettings } from "user/settings-types.d";

export const DEFAULT_USER_SETTINGS: Readonly<UserSettings> = Object.freeze({
  userId: "user_default",
  theme: "dark",
  language: "en",
  iconTheme: "lucide",
  customIconMap: {},
  customIconBasePath: "",
  customIconPackId: "",
  customIconPackName: "",
  customIconPackNickname: "",
  customIconPackMappingFile: "",
  confirmRuleDeletion: true,
});

/** Creates an isolated default user profile with its own empty custom icon map.
 * @param userId Typed userId input; defaults to DEFAULT_USER_SETTINGS.userId.
 * @returns UserSettings produced by the described calculation or render.
 */
export function createDefaultUserSettings(userId = DEFAULT_USER_SETTINGS.userId): UserSettings {
  return {
    ...DEFAULT_USER_SETTINGS,
    userId: userId || DEFAULT_USER_SETTINGS.userId,
    customIconMap: {},
  };
}

/** Combines defaults with current and incoming preference fields while preserving a usable user ID and icon-map object.
 * @param current Typed current input.
 * @param incoming Typed incoming input.
 * @returns UserSettings produced by the described calculation or render.
 */
export function mergeUserSettings(
  current: UserSettings | null | undefined,
  incoming: Partial<UserSettings> | null | undefined,
): UserSettings {
  return {
    ...createDefaultUserSettings(current?.userId),
    ...(current ?? {}),
    ...(incoming ?? {}),
    language: normalizeLanguage(incoming?.language ?? current?.language),
    userId: incoming?.userId || current?.userId || DEFAULT_USER_SETTINGS.userId,
    customIconMap: incoming?.customIconMap ?? current?.customIconMap ?? {},
  };
}

/** Builds portable profile values; pack-backed profiles persist references rather than session-only hydrated Blob URLs.
 * @param settings Active user preference values; persistence occurs only through explicit save.
 * @param normalizeCustomIconMap Typed normalizeCustomIconMap input.
 * @returns UserSettings produced by the described calculation or render.
 */
export function buildPersistableUserSettings(
  settings: UserSettings,
  normalizeCustomIconMap: (value: CustomIconMap) => CustomIconMap,
): UserSettings {
  const safe = mergeUserSettings(undefined, settings);
  const hasWorkspacePack = Boolean(String(safe.customIconPackId || "").trim());
  return {
    userId: safe.userId,
    theme: safe.theme,
    language: normalizeLanguage(safe.language),
    iconTheme: safe.iconTheme,
    customIconPackId: safe.customIconPackId || "",
    customIconPackName: safe.customIconPackName || "",
    customIconPackNickname: safe.customIconPackNickname || "",
    customIconPackMappingFile: safe.customIconPackMappingFile || "",
    customIconMap: hasWorkspacePack ? {} : normalizeCustomIconMap(safe.customIconMap || {}),
    customIconBasePath: safe.customIconBasePath || "",
    confirmRuleDeletion: safe.confirmRuleDeletion !== false,
  };
}

/** Trims the requested user ID and supplies the default ID when empty; path safety is enforced by filesystem adapters.
 * @param userId Typed userId input.
 * @returns string produced by the described calculation or render.
 */
export function sanitizeUserId(userId: unknown): string {
  const trimmed = String(userId ?? "").trim();
  return trimmed || DEFAULT_USER_SETTINGS.userId;
}

export type { UserSettings } from "user/settings-types.d";
