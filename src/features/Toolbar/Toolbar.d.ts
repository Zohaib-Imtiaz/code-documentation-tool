export type ToolbarIconTheme =
  "lucide" | "material" | "outline" | "compact" | "emoji" | "unicode" | "brackets" | "custom";

export interface ToolbarCommands {
  applySearch: (query: string) => void;
  openFilterBuilder: () => void;
  changeIconTheme: (theme: ToolbarIconTheme) => void | Promise<void>;
  openCustomIconManager: () => void | Promise<void>;
  openTagManager: () => void;
  setAllFoldersExpanded: (expanded: boolean) => void;
  openDocumentationQueue: () => void;
}

export interface ToolbarProps {
  commands?: ToolbarCommands;
}
