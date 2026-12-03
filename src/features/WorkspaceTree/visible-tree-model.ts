import { findWorkspaceTreeNode } from "core/WorkspaceTree/WorkspaceTree";
import type {
  VisibilityContext,
  VisibleTreeModel,
  VisibleTreeRow,
} from "features/WorkspaceTree/visible-tree-model.d";
import type { DirectoryNode } from "state/application-store";

/** Implements buildVisibleTreeModel within features/WorkspaceTree/visible-tree-model; produces { rows: [], matchedNodeCount: 0, visibleRoot: null } or { rows, matchedNodeCount, visibleRoot }.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param context Typed context input.
 * @returns VisibleTreeModel produced by the described calculation or render.
 * @remarks Branches on !root.
 */
export function buildVisibleTreeModel(
  root: DirectoryNode | null,
  context: VisibilityContext,
): VisibleTreeModel {
  if (!root) return { rows: [], matchedNodeCount: 0, visibleRoot: null };

  const visibleRoot = context.focusRootPath ? findNodeByPath(root, context.focusRootPath) : root;
  const rows: VisibleTreeRow[] = [];
  let matchedNodeCount = 0;

  /** Implements visit within features/WorkspaceTree/visible-tree-model; delegates to context.hasMatch, Boolean, rows.push, node.children.filter, siblings.forEach.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @param depth Typed depth input.
   * @param parentPath Typed parentPath input.
   * @param position Typed position input.
   * @param setSize Typed setSize input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !context.hasMatch(node); !isFolder || !isExpanded || !node.children. Assignments: matchedNodeCount.
   */
  const visit = (
    node: DirectoryNode,
    depth: number,
    parentPath: string | null,
    position: number,
    setSize: number,
  ): void => {
    if (!context.hasMatch(node)) return;

    matchedNodeCount += 1;
    const isFolder = node.type === "folder";
    const isExpanded = isFolder && Boolean(context.expandedFolders[node.path]);
    rows.push({
      node,
      depth,
      isFolder,
      isExpanded,
      isSelected: node.path === context.selectedPath,
      parentPath,
      position,
      setSize,
    });

    if (!isFolder || !isExpanded || !node.children) return;
    const siblings = node.children.filter(context.hasMatch);
    siblings.forEach(
      /** Runs the siblings.forEach; produces visit(child, depth + 1, node.path, index + 1, siblings.length). Inputs: child, index. Returns: void; effect only. */ (
        child,
        index,
      ) => visit(child, depth + 1, node.path, index + 1, siblings.length),
    );
  };

  visit(visibleRoot ?? root, 0, null, 1, 1);

  return { rows, matchedNodeCount, visibleRoot };
}

/** Implements findNodeByPath within features/WorkspaceTree/visible-tree-model; produces findWorkspaceTreeNode(root, path).
 * @param root Workspace root or authorized directory captured by the caller.
 * @param path Root-relative node or asset path used by this operation.
 * @returns DirectoryNode | null produced by the described calculation or render.
 */
export function findNodeByPath(
  root: DirectoryNode | null,
  path: string | null,
): DirectoryNode | null {
  return findWorkspaceTreeNode(root, path);
}

export type { VisibleTreeModel, VisibleTreeRow } from "features/WorkspaceTree/visible-tree-model.d";
