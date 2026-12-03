import type { WorkspaceRescanDiff } from "core/Workspace/Workspace";
import type { DirectoryNode } from "state/application-store";

/** Transfers existing descriptions, purposes and tags into the scanned tree, including recognized moved nodes; only the owned scanned tree is mutated.
 * @param scannedTree Typed scannedTree input.
 * @param existingTree Typed existingTree input.
 * @param diff Typed diff input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on !existingTree.
 */
export function mergePreservingMetadata(
  scannedTree: DirectoryNode,
  existingTree: DirectoryNode | null,
  diff: WorkspaceRescanDiff,
): void {
  if (!existingTree) return;
  const existing = new Map<string, DirectoryNode>();

  /** Implements collect within runtime/workspace-runtime; delegates to existing.set, node.children?.forEach.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   */
  const collect = (node: DirectoryNode): void => {
    existing.set(node.path, node);
    node.children?.forEach(collect);
  };
  collect(existingTree);
  const moved = new Map(
    diff.moved.map(
      /** Runs the diff.moved.map; produces [entry.to, existing.get(entry.from)]. Inputs: entry. Returns: [string, DirectoryNode | undefined]. */ (
        entry,
      ) => [entry.to, existing.get(entry.from)],
    ),
  );

  /** Implements apply within runtime/workspace-runtime; delegates to existing.get, moved.get, node.children?.forEach.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on source. Assignments: node.description, node.purpose, node.layer, node.contentTags.
   */
  const apply = (node: DirectoryNode): void => {
    const source = existing.get(node.path) ?? moved.get(node.path);
    if (source) {
      node.description = source.description;
      node.purpose = source.purpose;
      node.layer = source.layer;
      node.contentTags = [...(source.contentTags ?? [])];
    }
    node.children?.forEach(apply);
  };
  apply(scannedTree);
}
