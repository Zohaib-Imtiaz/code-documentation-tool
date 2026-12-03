import type { IconName } from "shared/icons/icon-names.d";
export type PresetIconThemeName = "lucide" | "outline" | "compact" | "material";
export type WorkspaceIconDescriptor =
  | { kind: "named"; value: IconName; color?: string; strokeWidth?: number }
  | { kind: "path"; value: string; color?: string }
  | { kind: "text"; value: string; color?: string }
  | { kind: "image"; value: string; color?: string };
