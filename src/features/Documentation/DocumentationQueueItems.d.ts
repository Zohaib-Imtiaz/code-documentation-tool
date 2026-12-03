import type { DocumentationWorkItem } from "core/Documentation/Documentation.d";

export interface DocumentationQueueItemsProps {
  items: readonly DocumentationWorkItem[];
  busy?: boolean;
  activePath: string | null;
  onOpenItem: (path: string) => void;
}
