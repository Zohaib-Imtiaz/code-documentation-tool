import type { WorkspaceOnboardingState, WorkspaceScanSettings } from "core/Workspace/Workspace";

export interface Props {
  open: boolean;
  detail: WorkspaceOnboardingState | null;
  onClose: () => void;
  onSettingsChange: (settings: WorkspaceScanSettings) => void;
  onChoose: (option: "scan" | "blank" | "sample") => void | Promise<void>;
}
