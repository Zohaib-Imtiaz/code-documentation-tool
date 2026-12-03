import type { DocumentationConfiguration } from "core/Documentation/Documentation";
import type {
  DocumentationPreviousResult,
  DocumentationViewSnapshot,
} from "features/Documentation/use-documentation.d";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getDocumentationResource, resolveDocumentationView } from "runtime/documentation-resource";
import type { DirectoryNode } from "state/application-store";

/** Implements useDocumentation within features/Documentation/use-documentation; produces resolveDocumentationView(snapshot, root?.path ?? null, configuration, previous).
 * @param root Workspace root or authorized directory captured by the caller.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns DocumentationViewSnapshot produced by the described calculation or render.
 * @remarks Branches on snapshot.result && previous.result !== snapshot.result.
 */
export function useDocumentation(
  root: DirectoryNode | null,
  configuration: DocumentationConfiguration,
): DocumentationViewSnapshot {
  const resource = getDocumentationResource(root, configuration);
  const snapshot = useSyncExternalStore(
    resource.subscribe,
    resource.getSnapshot,
    resource.getSnapshot,
  );
  const [previous, setPrevious] = useState<DocumentationPreviousResult>(
    /** Runs the useState callback; produces ({ path: root?.path ?? null, configuration, result: snapshot.result }). No arguments. Returns: the projected value described above. */ () => ({
      path: root?.path ?? null,
      configuration,
      result: snapshot.result,
    }),
  );
  // Preserve a displayed queue during an edit while its new immutable root is processed.
  // A different scope or color configuration cannot reuse those displayed results.
  if (snapshot.result && previous.result !== snapshot.result)
    setPrevious({ path: root?.path ?? null, configuration, result: snapshot.result });
  useEffect(
    /** Runs the lifecycle effect; delegates to resource.load. No arguments. Returns: void; effect only. */ () => {
      resource.load();
    },
    [resource, snapshot.status],
  );
  return resolveDocumentationView(snapshot, root?.path ?? null, configuration, previous);
}
