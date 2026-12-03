import type { LanguageCode } from "core/Localization/Localization.d";
import type { UserSettings } from "user/settings-types";
export interface UserSettingsCommands {
  save: (settings: UserSettings) => void | Promise<void>;
  switchUser: (userId: string) => void | Promise<void>;
  hasWorkspacePersistence: boolean;
  setLanguage?: (language: LanguageCode) => void | Promise<void>;
  setRuleDeletionConfirmation: (enabled: boolean) => void;
}
export interface UserSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  commands?: UserSettingsCommands;
}
