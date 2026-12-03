import type { TagKind } from "features/Toolbar/TagManagerDialog.d";
import type { WorkspaceConfiguration } from "core/Workspace/Workspace";
export interface RuleDeletionRequest {
  kind: TagKind;
  name: string;
  userId: string;
  configuration: WorkspaceConfiguration;
}
export interface RuleDeletionDialogProps {
  request: RuleDeletionRequest;
  onCancel: () => void;
  onConfirm: (suppress: boolean) => void;
}
