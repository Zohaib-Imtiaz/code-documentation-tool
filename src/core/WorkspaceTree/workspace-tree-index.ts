import type { WorkspaceTreeIndex } from "core/WorkspaceTree/workspace-tree-index.d";
import type { DirectoryNode } from "state/application-store";

const indexes = new WeakMap<DirectoryNode, WorkspaceTreeIndex>();
const counts = new WeakMap<DirectoryNode, number>();
const folders = new WeakMap<DirectoryNode, readonly string[]>();

// Counting and folder options must not eagerly allocate a Map entry per file
// before a connected tree can be published. Branch caches also survive leaf edits.

/** Computes node counts lazily with WeakMap branch reuse for immutable trees.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns number produced by the described calculation or render.
 * @remarks Branches on cached !== undefined. Assignments: count.
 */
export function getWorkspaceTreeCount(root: DirectoryNode): number {
  const cached = counts.get(root);
  if (cached !== undefined) return cached;
  let count = 1;
  for (const child of root.children ?? [])
    count += child.children?.length ? getWorkspaceTreeCount(child) : 1;
  counts.set(root, count);
  return count;
}

/** Collects and caches folder paths independently from the full node index.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns readonly string[] produced by the described calculation or render.
 * @remarks Branches on cached; child.type === "folder" || child.children?.length.
 */
export function getWorkspaceFolderPaths(root: DirectoryNode): readonly string[] {
  const cached = folders.get(root);
  if (cached) return cached;
  const paths: string[] = root.type === "folder" ? [root.path] : [];
  for (const child of root.children ?? []) {
    if (child.type === "folder" || child.children?.length)
      for (const path of getWorkspaceFolderPaths(child)) paths.push(path);
  }
  const result = Object.freeze(paths);
  folders.set(root, result);
  return result;
}
// Published trees are immutable snapshots. A fresh root gets a fresh index;
// discarded roots and their indexes remain eligible for garbage collection.

/** Builds a lazy path-to-node map for one immutable root and reuses it on subsequent lookup.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns WorkspaceTreeIndex produced by the described calculation or render.
 * @remarks Branches on cached; node.type === "folder". Assignments: nodeCount, index.
 */
export function getWorkspaceTreeIndex(root: DirectoryNode): WorkspaceTreeIndex {
  const cached = indexes.get(root);
  if (cached) return cached;
  const nodes = new Map<string, DirectoryNode>(),
    folderPaths: string[] = [];
  let nodeCount = 0;
  const stack = [root];
  while (stack.length) {
    const node = stack.pop()!;
    nodes.set(node.path, node);
    nodeCount += 1;
    if (node.type === "folder") folderPaths.push(node.path);
    for (let index = (node.children?.length ?? 0) - 1; index >= 0; index -= 1)
      stack.push(node.children![index]!);
  }
  const result = { nodes, folderPaths, nodeCount };
  indexes.set(root, result);
  return result;
}

/** Rebuilds only ancestors of a changed node and preserves references for every unaffected branch.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param targetPath Typed targetPath input.
 * @param replacement Typed replacement input.
 * @returns DirectoryNode produced by the described calculation or render.
 * @remarks Branches on targetPath === root.path; !replacement; !index.nodes.has(targetPath). Assignments: next, path.
 * @throws new Error("The root workspace node cannot be deleted."); new Error("The selected workspace node no longer exists."); new Error("The target path has no valid parent.")
 */
export function replaceWorkspaceTreeBranch(
  root: DirectoryNode,
  targetPath: string,
  replacement: DirectoryNode | null,
): DirectoryNode {
  if (targetPath === root.path) {
    if (!replacement) throw new Error("The root workspace node cannot be deleted.");
    return replacement;
  }
  const index = getWorkspaceTreeIndex(root);
  if (!index.nodes.has(targetPath))
    throw new Error("The selected workspace node no longer exists.");
  let path = targetPath,
    next = replacement;
  while (path !== root.path) {
    const parentPath = path.slice(0, path.lastIndexOf("/"));
    const parent = index.nodes.get(parentPath);
    if (!parent?.children) throw new Error("The target path has no valid parent.");
    const children = parent.children.flatMap(
      /** Runs the parent.children.flatMap callback; produces child.path === path ? next ? [next] : [] : [child]. Inputs: child. Returns: DirectoryNode[]. */ (
        child,
      ) => (child.path === path ? (next ? [next] : []) : [child]),
    );
    next = { ...parent, children };
    path = parentPath;
  }
  return next!;
}
