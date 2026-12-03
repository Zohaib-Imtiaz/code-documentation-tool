import type {
  DocumentationConfiguration,
  DocumentationScope,
} from "core/Documentation/Documentation";
import type { DirectoryNode } from "state/application-store";
export interface DocumentationScopeCardProps {
  root: DirectoryNode | null;
  configuration: DocumentationConfiguration;
  scope: DocumentationScope;
  title: string;
  onFindUndocumented: (scope: DocumentationScope) => void;
}
