import type { WorkspaceConfiguration } from "core/Workspace/Workspace";
import type { WorkspaceImport } from "core/Workspace/Workspace.validation.d";
import type { VersionSnapshot } from "core/Versions/Versions";
import type {
  DocumentationConfiguration,
  DocumentationHealth,
  DocumentationWorkItem,
} from "core/Documentation/Documentation";
import type { WorkspaceFilterCriteria } from "core/WorkspaceFilters/WorkspaceFilters";
import type { DirectoryNode } from "state/application-store";

export interface FilterResult {
  matched: string[];
  ancestors: string[];
  expansion: Record<string, boolean>;
}
export interface DocumentationResult {
  health: Readonly<DocumentationHealth>;
  items: readonly DocumentationWorkItem[];
}
export interface WorkspaceTaskMap {
  import: {
    input: { text: string; configuration: WorkspaceConfiguration };
    result: { input: WorkspaceImport; configuration: WorkspaceConfiguration };
  };
  version: { input: { text: string; label: string }; result: VersionSnapshot };
  documentation: {
    input: { root: DirectoryNode; configuration: DocumentationConfiguration };
    result: DocumentationResult;
  };
  filter: {
    input: {
      root: DirectoryNode;
      criteria: WorkspaceFilterCriteria;
      layers: Record<string, string>;
    };
    result: FilterResult;
  };
}
export type WorkspaceTaskKind = keyof WorkspaceTaskMap;
export interface TaskProgressValue {
  phase: string;
  completed?: number;
  total?: number;
}
export type WorkspaceWorkerRequest = {
  [K in WorkspaceTaskKind]: {
    id: string;
    revision: string;
    kind: K;
    input: WorkspaceTaskMap[K]["input"];
  };
}[WorkspaceTaskKind];
export type WorkspaceWorkerResponse = { id: string; revision: string } & (
  | { type: "progress"; progress: TaskProgressValue }
  | { type: "result"; result: WorkspaceTaskMap[WorkspaceTaskKind]["result"]; processingMs: number }
  | { type: "error"; message: string }
);
export type ProgressReporter = (progress: TaskProgressValue) => void;
