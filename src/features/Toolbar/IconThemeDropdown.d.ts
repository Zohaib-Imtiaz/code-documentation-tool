import type { ToolbarCommands } from "features/Toolbar/Toolbar.d";

export interface IconThemeDropdownProps {
  commands?: Pick<ToolbarCommands, "changeIconTheme" | "openCustomIconManager">;
}
