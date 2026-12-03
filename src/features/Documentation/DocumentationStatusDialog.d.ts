import type { DocumentationScope } from "core/Documentation/Documentation";

export interface DocumentationStatusDialogProps {
  onFindUndocumented: (scope: DocumentationScope) => void;
}
