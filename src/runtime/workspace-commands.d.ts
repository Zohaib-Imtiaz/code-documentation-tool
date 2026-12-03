export interface WorkspaceCommands {
  connectDiskDirectory?: () => void | Promise<void>;
  rescanWorkspace?: () => void | Promise<void>;
  chooseOnboardingOption?: (option: "scan" | "blank" | "sample") => void | Promise<void>;
  syncOnboardingScanSettings?: (settings: {
    scanExcludes: string;
    parseGitignore: boolean;
  }) => void;
  rebuildScanFromModal?: (settings: {
    scanExcludes: string;
    parseGitignore: boolean;
  }) => void | Promise<void>;
  applyRescanChanges?: () => void;
  loadSampleProject?: () => void | Promise<void>;
  selectNode?: (path: string) => void;
  toggleFolder?: (path: string) => void;
  setKeyboardFocus?: (path: string) => void;
  focusSelectedFolder?: () => void;
  clearFocusMode?: () => void;
  requestDetailsEdit?: () => void;
  applySearch?: (query: string) => void;
}
