import type { UserSettings } from "user/settings-types";

import type { CustomIconMap } from "core/IconTheme/custom-icons";

export type UserProfileLoadSource = "disk" | "browser storage" | "defaults";

/** Tracks actual persistence independently of the defaults used as a draft baseline. */
export interface SavedUserProfile {
  source: UserProfileLoadSource;
  settings: UserSettings | null;
  diskStatus: "unavailable" | "missing" | "saved" | "error";
  diskSettings: UserSettings | null;
}

export interface UserPreferenceDraft {
  saved: UserSettings;
  draft: UserSettings;
  profile: SavedUserProfile;
}

export interface UserProfileLoadResult {
  settings: UserSettings;
  loadedFrom: UserProfileLoadSource;
  savedProfile: SavedUserProfile;
  warning?: string;
}

export interface UserProfileServiceOptions {
  getVersionsDirectory: () => FileSystemDirectoryHandle | null;
  normalizeCustomIconMap?: (value: CustomIconMap) => CustomIconMap;
}
