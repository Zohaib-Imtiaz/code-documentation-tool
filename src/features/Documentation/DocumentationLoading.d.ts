import type { DocumentationConfiguration } from "core/Documentation/Documentation";
import type { DirectoryNode } from "state/application-store";
import type { DocumentationResourceSnapshot } from "runtime/documentation-resource.d";
export interface DocumentationLoadingProps {
  root: DirectoryNode | null;
  configuration: DocumentationConfiguration;
  snapshot: DocumentationResourceSnapshot;
}
