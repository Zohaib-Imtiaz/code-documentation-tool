import type { SavedUserProfile } from "user/profile-service.d";
import type { UserSettings } from "user/settings-types";
export interface UserPreferenceComparisonProps {
  settings: UserSettings;
  profile?: SavedUserProfile;
}
