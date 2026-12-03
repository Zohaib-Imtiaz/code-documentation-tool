import type {
  DocumentationHealth,
  DocumentationWorkItem,
} from "core/Documentation/Documentation.d";
import type { DirectoryNode } from "state/application-store";
export interface DocumentationCache {
  health: WeakMap<DirectoryNode, Readonly<DocumentationHealth>>;
  items: WeakMap<DirectoryNode, readonly DocumentationWorkItem[]>;
}
