import { normalizeLanguage } from "core/Localization/language-options";
import { loadLanguageMessages } from "core/Localization/Localization";
import type { LanguageCode } from "core/Localization/Localization.d";
import { getConnectionRevision } from "filesystem/browser-filesystem";
import { publishUserSettings } from "runtime/settings-runtime";
import { applicationStore } from "state/application-store";

let generation = 0;

/** Loads a requested catalog before applying a language draft, discarding superseded or stale requests.
 * @param language Supported locale selected by the active user.
 * @returns Completion without persistence; Save User Settings remains the only profile write.
 */
export async function setLanguage(language: LanguageCode): Promise<void> {
  const request = ++generation;
  const before = applicationStore.getSnapshot().user.settings;
  const revision = getConnectionRevision();
  const next = normalizeLanguage(language);
  let ownerChanged = false;
  const unsubscribe = applicationStore.subscribe(
    /** Invalidates the pending selection even if a user switches away and back during loading. Returns: no value. */ () => {
      if (applicationStore.getSnapshot().user.userId !== before.userId) ownerChanged = true;
    },
  );
  try {
    await loadLanguageMessages(next);
  } finally {
    unsubscribe();
  }
  const current = applicationStore.getSnapshot().user.settings;
  if (
    request !== generation ||
    revision !== getConnectionRevision() ||
    ownerChanged ||
    current.userId !== before.userId
  )
    return;
  publishUserSettings({ ...current, language: next });
}
