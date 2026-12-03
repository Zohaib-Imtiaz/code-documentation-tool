import type { PreferenceComparisonRow } from "user/preference-comparison.d";
import type { UserSettings } from "user/settings-types";
import { buildPersistableUserSettings } from "user/settings-types";

/** Formats every persisted preference for comparison without exposing session-only Blob URLs or rendering a large mapping document.
 * @param settings Portable profile or currently applied settings.
 * @returns Ordered labeled values suitable for a settings comparison table.
 */
function preferenceValues(
  settings: UserSettings,
): ReadonlyArray<readonly [string, string, string]> {
  const portable = buildPersistableUserSettings(
    settings,
    /** Retains portable mappings for comparison. Inputs: mapping. Returns: mapping. */ (mapping) =>
      mapping,
  );
  const map = JSON.stringify(portable.customIconMap);
  return [
    ["Interface theme", portable.theme === "light" ? "Light" : "Dark", portable.theme],
    [
      "Interface language",
      portable.language === "ur" ? "اردو" : "English",
      portable.language ?? "en",
    ],
    ["Worktree icon theme", portable.iconTheme, portable.iconTheme],
    ["Custom icon pack", portable.customIconPackId || "None", portable.customIconPackId],
    ["Pack name", portable.customIconPackName || "None", portable.customIconPackName],
    ["Pack nickname", portable.customIconPackNickname || "None", portable.customIconPackNickname],
    [
      "Icon mapping file",
      portable.customIconPackMappingFile || "None",
      portable.customIconPackMappingFile,
    ],
    ["Icon asset path", portable.customIconBasePath || "None", portable.customIconBasePath],
    [
      "Inline icon mapping",
      portable.customIconPackId
        ? "Loaded from the saved pack"
        : map === "{}"
          ? "None"
          : "Custom mapping",
      map,
    ],
    [
      "Confirm rule deletion",
      portable.confirmRuleDeletion ? "Enabled" : "Disabled",
      String(portable.confirmRuleDeletion),
    ],
  ];
}

/** Compares applied preferences against an actual saved profile; absent profiles stay absent rather than being represented as saved defaults.
 * @param applied Current live user preferences.
 * @param saved Actual saved profile, or null for a first-time user.
 * @returns Comparable rows with explicit new/changed flags; hydration of pack assets is excluded.
 */
export function compareUserPreferences(
  applied: UserSettings,
  saved: UserSettings | null,
): PreferenceComparisonRow[] {
  const savedValues = saved ? preferenceValues(saved) : null;
  return preferenceValues(applied).map(
    /** Matches each applied field to its saved counterpart. Inputs: row and index. Returns: comparison row. */ (
      [label, value, identity],
      index,
    ) => ({
      label,
      applied: value,
      saved: savedValues?.[index]?.[1] ?? null,
      changed: !savedValues || savedValues[index]?.[2] !== identity,
    }),
  );
}

/** Compares portable profile values while excluding hydrated pack Blob URLs, so asset restoration does not create false unsaved changes.
 * @param left Typed left input.
 * @param right Typed right input.
 * @returns boolean produced by the described calculation or render.
 */
export function samePreferences(left: UserSettings, right: UserSettings): boolean {
  return (
    JSON.stringify(
      buildPersistableUserSettings(
        left,
        /** Runs the buildPersistableUserSettings callback; produces map. Inputs: map. Returns: CustomIconMap. */ (
          map,
        ) => map,
      ),
    ) ===
    JSON.stringify(
      buildPersistableUserSettings(
        right,
        /** Runs the buildPersistableUserSettings callback; produces map. Inputs: map. Returns: CustomIconMap. */ (
          map,
        ) => map,
      ),
    )
  );
}
