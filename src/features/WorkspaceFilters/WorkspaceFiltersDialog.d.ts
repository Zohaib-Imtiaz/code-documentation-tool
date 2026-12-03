import type { WorkspaceFilterNodeType } from "core/WorkspaceFilters/WorkspaceFilters";

export interface FilterDraft {
  text: string;
  type: WorkspaceFilterNodeType;
  layer: string;
  contentTags: string[];
  ext: string;
  path: string;
  name: string;
  undocumented: boolean;
  untagged: boolean;
  unassigned: boolean;
}

export interface WorkspaceFiltersDialogProps {
  open: boolean;
  query: string;
  onOpenChange: (open: boolean) => void;
  onApply: (query: string) => void;
}
