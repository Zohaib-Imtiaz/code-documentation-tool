import type { DocumentationWorkItem } from "core/Documentation/Documentation";

export interface DocumentationQueueCommands {
  initializeQueueOrder: (rootPath: string, items: readonly DocumentationWorkItem[]) => void;
  setActiveQueueItem: (path: string, index: number, snapshot: DocumentationWorkItem | null) => void;
  closeQueue: () => void;
  setQueueQuery: (query: string) => void;
  log: (message: string) => void;
}

export interface DocumentationQueueProps {
  onOpenItem: (path: string) => void;
  commands?: DocumentationQueueCommands;
}

export interface DocumentationQueueContentProps extends DocumentationQueueProps {
  onAfterClose: () => void;
}
