import { normalizeLanguage } from "core/Localization/language-options";
import { loadLanguageMessages } from "core/Localization/Localization";
import { isRecord } from "core/Workspace/Workspace.validation";
import {
  getConnectedVersionsDirectory,
  getConnectionRevision,
  isMissingFile,
  readTextFile,
} from "filesystem/browser-filesystem";
import { writeTextTransaction } from "filesystem/text-transaction";
import { openCustomIconManager } from "runtime/custom-icon-dialog-runtime";
import { appendApplicationLog, showApplicationNotice } from "runtime/feedback-controller";
import { applyDocumentLanguage } from "shared/localization/apply-document-language";
import { applyDocumentTheme, type ThemeMode } from "shared/theme/applyTheme";
import { applicationStore, setApplicationState } from "state/application-store";
import { mergeWorkspaceConfiguration } from "core/Workspace/Workspace.configuration-import";
import { samePreferences } from "user/preference-comparison";
import { UserProfileService } from "user/profile-service";
import type { SavedUserProfile, UserPreferenceDraft } from "user/profile-service.d";
import {
  buildPersistableUserSettings,
  createDefaultUserSettings,
  sanitizeUserId,
  type UserSettings,
} from "user/settings-types";

const ACTIVE_USER_KEY = "directoryVisualizer.activeUser";
const WORKSPACE_CONFIGURATION_KEY = "directoryVisualizer.workspaceConfiguration";

const profileService = new UserProfileService({
  getVersionsDirectory: getConnectedVersionsDirectory,
});

const scopeDrafts = new WeakMap<FileSystemDirectoryHandle, Map<string, UserPreferenceDraft>>();
const browserDrafts = new Map<string, UserPreferenceDraft>();
let userGeneration = 0;
let settingsSave: Promise<void> | null = null;
let configurationSave: Promise<void> | null = null;

/** Returns the in-memory preference cache for the current versions-directory identity, or the separate unbound-browser cache.
 * @returns Map<string, UserPreferenceDraft> produced by the described calculation or render.
 * @remarks Branches on !directory; !values. Assignments: values.
 */
function drafts(): Map<string, UserPreferenceDraft> {
  const directory = getConnectedVersionsDirectory();
  if (!directory) return browserDrafts;
  let values = scopeDrafts.get(directory);
  if (!values) {
    values = new Map();
    scopeDrafts.set(directory, values);
  }
  return values;
}

/** Applies the theme and publishes the active user’s session preferences, preserving the saved baseline unless loading a saved profile. Updates the dirty indicator without writing profile bytes; only the active-user pointer is best-effort browser metadata.
 * @param settings Active user preference values; persistence occurs only through explicit save.
 * @param saved Resets the comparison baseline when a profile or defaults are loaded.
 * @param savedProfile Actual persistence provenance, independent of the default baseline.
 * @returns No return value; applies the described interaction or side effect.
 */
export function publishUserSettings(
  settings: UserSettings,
  saved = false,
  savedProfile?: SavedUserProfile,
): void {
  const previous = applicationStore.getSnapshot();
  const values = drafts();
  const baseline = saved
    ? settings
    : (values.get(settings.userId)?.saved ?? previous.user.settings);
  const profile = savedProfile ??
    values.get(settings.userId)?.profile ?? {
      source: "defaults",
      settings: null,
      diskStatus: getConnectedVersionsDirectory() ? "missing" : "unavailable",
      diskSettings: null,
    };
  values.set(settings.userId, { saved: baseline, draft: settings, profile });
  applyDocumentTheme(settings.theme as ThemeMode);
  applyDocumentLanguage(normalizeLanguage(settings.language));
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...current, user: { userId: settings.userId, settings }, ui: { ...current.ui, theme: settings.theme, preferences: { ...current.ui.preferences, dirty: !sameP…; preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
      current,
    ) => ({
      ...current,
      user: { userId: settings.userId, settings },
      ui: {
        ...current.ui,
        theme: settings.theme,
        preferences: {
          ...current.ui.preferences,
          savedProfile: profile,
          dirty: !samePreferences(settings, baseline),
          error: saved ? "" : current.ui.preferences.error,
        },
        iconHydration:
          settings.iconTheme === "custom" && current.user.userId === settings.userId
            ? current.ui.iconHydration
            : { status: "idle", packId: "", message: "", missingAssets: 0 },
      },
    }),
  );
  try {
    localStorage.setItem(ACTIVE_USER_KEY, settings.userId);
  } catch {
    /* The profile draft remains usable without browser storage. */
  }
}

/** Displays a recoverable profile-loading warning when disk or browser preferences could not be read; silent missing profiles use defaults.
 * @param warning Typed warning input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on warning.
 */
function warnProfile(warning: string | undefined): void {
  if (warning) showApplicationNotice({ title: "Preferences recovered", message: warning });
}

/** Loads the remembered active user and browser workspace configuration without overwriting intervening theme edits or a changed workspace binding.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on revision !== getConnectionRevision() || before !== applicationStore.getSnapshot().user.se…; stored. Awaited work: profileService.load(current, userId). Assignments: userId.
 */
export async function initializeSettings(): Promise<void> {
  const revision = getConnectionRevision();
  const before = applicationStore.getSnapshot().user.settings;
  let userId = "user_default";
  try {
    userId = localStorage.getItem(ACTIVE_USER_KEY) || userId;
  } catch {
    /* Use defaults. */
  }
  const current = createDefaultUserSettings(userId);
  const result = await profileService.load(current, userId);
  await loadLanguageMessages(normalizeLanguage(result.settings.language));
  if (
    revision !== getConnectionRevision() ||
    before !== applicationStore.getSnapshot().user.settings
  )
    return;
  publishUserSettings(result.settings, true, result.savedProfile);
  warnProfile(result.warning);
  try {
    const stored = localStorage.getItem(WORKSPACE_CONFIGURATION_KEY);
    if (stored) {
      setApplicationState(
        /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, configuration: mergeWorkspaceConfiguration(previous.workspace.configuration, JSON.parse(stored)) }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
          previous,
        ) => ({
          ...previous,
          workspace: {
            ...previous.workspace,
            configuration: mergeWorkspaceConfiguration(
              previous.workspace.configuration,
              JSON.parse(stored),
            ),
          },
        }),
      );
    }
  } catch {
    /* Ignore invalid browser configuration and keep defaults. */
  }
}

/** Loads the connected workspace’s configuration and user profile concurrently, validates before publishing and reuses that workspace’s remembered session draft when present.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on revision !== getConnectionRevision(); parsed. Awaited work: Promise.all([ profileService.load(current.user.settings, current.user.userId), configurat….
 * @throws new DOMException("Workspace changed", "AbortError")
 */
export async function loadConnectedSettings(): Promise<void> {
  const revision = getConnectionRevision();
  const current = applicationStore.getSnapshot();
  const versionsDirectory = getConnectedVersionsDirectory();
  const configurationPromise = versionsDirectory
    ? readTextFile(versionsDirectory, "workspace_config.json")
        .then(
          /** Runs the promise then continuation; produces parsed. Inputs: value. Returns: Record<string, unknown>. Guards: !isRecord(parsed). */ (
            value,
          ) => {
            const parsed: unknown = JSON.parse(value);
            if (!isRecord(parsed)) throw new Error("Invalid workspace configuration.");
            return parsed;
          },
        )
        .catch(
          /** Runs the promise catch continuation; produces null. Inputs: reason. Returns: null. Guards: isMissingFile(reason). */ (
            reason: unknown,
          ) => {
            if (isMissingFile(reason)) return null;
            throw reason;
          },
        )
    : Promise.resolve(null);
  const [loaded, parsed] = await Promise.all([
    profileService.load(current.user.settings, current.user.userId),
    configurationPromise,
  ]);
  if (revision !== getConnectionRevision())
    throw new DOMException("Workspace changed", "AbortError");
  const configuration = parsed
    ? mergeWorkspaceConfiguration(current.workspace.configuration, parsed)
    : current.workspace.configuration;
  const remembered = drafts().get(loaded.settings.userId);
  await loadLanguageMessages(normalizeLanguage((remembered?.draft ?? loaded.settings).language));
  if (revision !== getConnectionRevision())
    throw new DOMException("Workspace changed", "AbortError");
  if (remembered)
    drafts().set(loaded.settings.userId, {
      ...remembered,
      saved: loaded.settings,
      profile: loaded.savedProfile,
    });
  publishUserSettings(remembered?.draft ?? loaded.settings, !remembered, loaded.savedProfile);
  warnProfile(loaded.warning);
  if (parsed) {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, configuration }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        workspace: { ...previous.workspace, configuration },
      }),
    );
  }
}

/** Refreshes the disk/browser comparison on opening Settings without replacing applied drafts or an intervening successful save.
 * @returns Completion promise; a changed workspace/user/profile invalidates the result.
 */
export async function refreshSavedUserProfile(): Promise<void> {
  if (settingsSave) return;
  const before = applicationStore.getSnapshot(),
    revision = getConnectionRevision(),
    values = drafts();
  const result = await profileService.load(before.user.settings, before.user.userId);
  const current = applicationStore.getSnapshot();
  if (
    settingsSave ||
    revision !== getConnectionRevision() ||
    before.user.userId !== current.user.userId ||
    before.ui.preferences.savedProfile !== current.ui.preferences.savedProfile
  )
    return;
  values.set(current.user.userId, {
    saved: result.settings,
    draft: current.user.settings,
    profile: result.savedProfile,
  });
  publishUserSettings(current.user.settings, false, result.savedProfile);
}

/** Serializes explicit configuration persistence and writes disk before browser storage with rollback and workspace/custom freshness guards. A concurrent save is rejected for a visible retry.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @param isStillCurrent Typed isStillCurrent input; defaults to () => true.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on configurationSave. Assignments: configurationSave.
 */
export function saveWorkspaceConfiguration(
  configuration = applicationStore.getSnapshot().workspace.configuration,
  isStillCurrent: () => boolean = /** Runs the local callback; produces true. No arguments. Returns: true. */ () =>
    true,
): Promise<void> {
  if (configurationSave)
    return Promise.reject(new Error("Workspace configuration is already saving. Wait and retry."));
  const revision = getConnectionRevision(),
    directory = getConnectedVersionsDirectory();

  /** Implements isCurrent within runtime/settings-runtime; produces revision === getConnectionRevision() && isStillCurrent().
   * @returns boolean produced by the described calculation or render.
   */
  const isCurrent = (): boolean => revision === getConnectionRevision() && isStillCurrent();

  /** Implements commit within runtime/settings-runtime; delegates to localStorage.setItem, JSON.stringify.
   * @returns No return value; applies the described interaction or side effect.
   */
  const commit = (): void => {
    localStorage.setItem(WORKSPACE_CONFIGURATION_KEY, JSON.stringify(configuration));
  };
  const pending = directory
    ? writeTextTransaction(
        directory,
        [{ path: "workspace_config.json", text: JSON.stringify(configuration, null, 2) }],
        { isCurrent, commit },
      )
    : Promise.resolve().then(commit);
  configurationSave = pending;
  void pending
    .finally(
      /** Runs the promise finally continuation; updates configurationSave. No arguments. Returns: void; effect only. Guards: configurationSave === pending. Updates: configurationSave. */ () => {
        if (configurationSave === pending) configurationSave = null;
      },
    )
    .catch(
      /** Runs the promise catch continuation; produces undefined. No arguments. Returns: undefined. */ () =>
        undefined,
    );
  return pending;
}

/** Explicitly persists one active user profile with duplicate-save and binding guards. Retains the draft and visible error on failure, and keeps newer theme/icon changes dirty when they occur during the captured save.
 * @param settings Active user preference values; persistence occurs only through explicit save.
 * @param log Typed log input; defaults to true.
 * @param isCurrent Freshness predicate evaluated before publishing or committing asynchronous work.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on settingsSave; settings.userId !== state.user.userId. Assignments: settingsSave. Publishes application state and may synchronously notify subscribers.
 */
export function saveUserSettings(
  settings: UserSettings,
  log = true,
  isCurrent: () => boolean = /** Runs the local callback; produces true. No arguments. Returns: true. */ () =>
    true,
): Promise<void> {
  if (settingsSave)
    return Promise.reject(new Error("User settings are already saving. Wait and retry."));
  const revision = getConnectionRevision(),
    state = applicationStore.getSnapshot(),
    values = drafts(),
    directory = getConnectedVersionsDirectory();
  const before = state.user.settings;
  if (settings.userId !== state.user.userId)
    return Promise.reject(new Error("Switch to the requested User ID before saving its settings."));

  /** Implements check within runtime/settings-runtime; produces isCurrent() && revision === getConnectionRevision() && state.user.userId === applicationStore.getSnapshot().user.userId.
   * @returns boolean produced by the described calculation or render.
   */
  const check = (): boolean =>
    isCurrent() &&
    revision === getConnectionRevision() &&
    state.user.userId === applicationStore.getSnapshot().user.userId;
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, preferences: { ...previous.ui.preferences, saving: true, error: "" } } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      ui: { ...previous.ui, preferences: { ...previous.ui.preferences, saving: true, error: "" } },
    }),
  );
  const pending = (
    /** Runs the local callback; delegates to check, profileService.save, applicationStore.getSnapshot, values.set, publishUserSettings. No arguments. Returns: Promise<void>. Guards: !check(); log; check(). Awaits: profileService.save(settings, check). */ async (): Promise<void> => {
      try {
        if (!check()) throw new DOMException("Settings operation superseded", "AbortError");
        await profileService.save(settings, check);
        if (!check()) throw new DOMException("Settings operation superseded", "AbortError");
        const latest = applicationStore.getSnapshot().user.settings;
        const portable = buildPersistableUserSettings(
          settings,
          /** Keeps portable non-pack mappings in the saved comparison snapshot. Inputs: mapping. Returns: the mapping. */ (
            mapping,
          ) => mapping,
        );
        const profile: SavedUserProfile = {
          source: directory ? "disk" : "browser storage",
          settings: portable,
          diskStatus: directory ? "saved" : "unavailable",
          diskSettings: directory ? portable : null,
        };
        values.set(settings.userId, {
          saved: settings,
          draft: latest === before ? settings : latest,
          profile,
        });
        publishUserSettings(latest === before ? settings : latest);
        if (log) appendApplicationLog(`Saved user settings for '${settings.userId}'.`);
      } catch (reason) {
        if (check())
          setApplicationState(
            /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, preferences: { ...previous.ui.preferences, error: reason instanceof Error ? reason.message : String(reason) } } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
              previous,
            ) => ({
              ...previous,
              ui: {
                ...previous.ui,
                preferences: {
                  ...previous.ui.preferences,
                  error: reason instanceof Error ? reason.message : String(reason),
                },
              },
            }),
          );
        throw reason;
      } finally {
        if (check())
          setApplicationState(
            /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, preferences: { ...previous.ui.preferences, saving: false } } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
              previous,
            ) => ({
              ...previous,
              ui: { ...previous.ui, preferences: { ...previous.ui.preferences, saving: false } },
            }),
          );
      }
    }
  )();
  settingsSave = pending;
  void pending
    .finally(
      /** Runs the promise finally continuation; updates settingsSave. No arguments. Returns: void; effect only. Guards: settingsSave === pending. Updates: settingsSave. */ () => {
        if (settingsSave === pending) {
          settingsSave = null;
          setApplicationState(
            /** Clears only the globally owned save-busy flag after success, failure or a binding change. Inputs: previous. Returns: the current preference snapshot with saving false. */ (
              previous,
            ) =>
              previous.ui.preferences.saving
                ? {
                    ...previous,
                    ui: {
                      ...previous.ui,
                      preferences: { ...previous.ui.preferences, saving: false },
                    },
                  }
                : previous,
          );
        }
      },
    )
    .catch(
      /** Runs the promise catch continuation; produces undefined. No arguments. Returns: undefined. */ () =>
        undefined,
    );
  return pending;
}

/** Loads another isolated profile or restores its remembered session draft without saving the outgoing user. Later switches supersede earlier loads; switching during a profile save is rejected.
 * @param requestedUserId Typed requestedUserId input.
 * @returns Promise of UserSettings; rejection follows the stated failure/guard contract.
 * @remarks Branches on settingsSave; generation !== userGeneration || revision !== getConnectionRevision(). Awaited work: profileService.load(current, userId).
 * @throws new Error("Wait for the current settings save before switching users."); new DOMException("User switch superseded", "AbortError")
 */
export async function switchUser(requestedUserId: string): Promise<UserSettings> {
  if (settingsSave) throw new Error("Wait for the current settings save before switching users.");
  const generation = ++userGeneration,
    revision = getConnectionRevision();
  const current = applicationStore.getSnapshot().user.settings;
  const userId = sanitizeUserId(requestedUserId),
    remembered = drafts().get(userId);
  const result = remembered
    ? { settings: remembered.draft, savedProfile: remembered.profile, warning: "" }
    : await profileService.load(current, userId);
  await loadLanguageMessages(normalizeLanguage(result.settings.language));
  if (generation !== userGeneration || revision !== getConnectionRevision())
    throw new DOMException("User switch superseded", "AbortError");
  publishUserSettings(result.settings, !remembered, result.savedProfile);
  warnProfile(result.warning);
  appendApplicationLog(
    `Switched active User ID from '${current.userId}' to '${result.settings.userId}'. Unsaved preferences remain session drafts.`,
  );
  return result.settings;
}

/** Toggles the live interface theme as an unsaved session preference; Save User Settings is the only profile persistence action.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Publishes application state and may synchronously notify subscribers.
 */
export async function toggleTheme(): Promise<void> {
  const current = applicationStore.getSnapshot().user.settings;
  const theme = current.theme === "light" ? "dark" : "light";
  publishUserSettings({ ...current, theme });
  appendApplicationLog(
    `Switched workspace style to ${theme === "light" ? "Light" : "Dark"}. Save User Settings to persist.`,
  );
}

/** Changes the live worktree preset as a draft, or opens pack management when Custom has no mapping or saved pack. Rehydrates a selected existing pack and propagates loading failure to event feedback.
 * @param iconTheme Typed iconTheme input.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on iconTheme === "custom" && !current.customIconPackId && !Object.keys(current.customIconMap…. Publishes application state and may synchronously notify subscribers.
 */
export async function changeIconTheme(iconTheme: string): Promise<void> {
  const current = applicationStore.getSnapshot().user.settings;
  if (
    iconTheme === "custom" &&
    !current.customIconPackId &&
    !Object.keys(current.customIconMap).length
  ) {
    openCustomIconManager();
    return;
  }
  publishUserSettings({ ...current, iconTheme });
  if (iconTheme === "custom" && current.customIconPackId) {
    const { ensureActiveCustomIconPack } = await import("runtime/custom-icon-runtime");
    await ensureActiveCustomIconPack();
  }
  appendApplicationLog(
    `Changed worktree icon theme to '${iconTheme}'. Save User Settings to persist.`,
  );
}

/** Applies a per-user rule-deletion preference immediately as a session draft; explicit Save User Settings persists it.
 * @param enabled Whether removing a layer or content tag requires confirmation.
 * @returns No value; updates the active user's applied preference and dirty state.
 */
export function setRuleDeletionConfirmation(enabled: boolean): void {
  publishUserSettings({
    ...applicationStore.getSnapshot().user.settings,
    confirmRuleDeletion: enabled,
  });
}
