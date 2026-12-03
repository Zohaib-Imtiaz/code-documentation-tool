import type { DocumentationConfiguration } from "core/Documentation/Documentation";
import type { DocumentationResult } from "workers/WorkspaceProcessing/workspace-protocol.d";
export interface DocumentationResourceSnapshot {
  status: "idle" | "loading" | "ready" | "error";
  result: DocumentationResult | null;
  error: string | null;
}
export interface DocumentationResource {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => DocumentationResourceSnapshot;
  load: () => void;
  retry: () => void;
}

export interface DocumentationPreviousResult {
  path: string | null;
  configuration: DocumentationConfiguration;
  result: DocumentationResult | null;
}
export interface DocumentationViewSnapshot extends DocumentationResourceSnapshot {
  refreshing: boolean;
}
