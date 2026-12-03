import type { LanguageCode } from "core/Localization/Localization.d";
import type { CustomIconMap } from "core/IconTheme/custom-icons";

export interface UserSettings {
  userId: string;
  theme: string;
  /** English is used for older profiles; changes persist only on explicit Save. */
  language?: LanguageCode;
  iconTheme: string;
  customIconMap: CustomIconMap;
  customIconBasePath: string;
  customIconPackId: string;
  customIconPackName: string;
  customIconPackNickname: string;
  customIconPackMappingFile: string;
  /** Defaults to true for older profiles. Only explicit Save User Settings persists a changed preference. */
  confirmRuleDeletion?: boolean;
}
