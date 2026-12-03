import type { WorkspaceRescanDiff } from "core/Workspace/Workspace";
import type { DirectoryNode } from "state/application-store";

/** Indexes nodes by path for rescan comparison.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @param map Typed map input; defaults to new Map<string, DirectoryNode>().
 * @returns Map<string, DirectoryNode> produced by the described calculation or render.
 * @remarks Branches on !node.
 */
function collectNodes(
  node: DirectoryNode | null,
  map = new Map<string, DirectoryNode>(),
): Map<string, DirectoryNode> {
  if (!node) return map;
  map.set(node.path, node);
  node.children?.forEach(
    /** Runs the node.children?.forEach; produces collectNodes(child, map). Inputs: child. Returns: Map<string, DirectoryNode>. */ (
      child,
    ) => collectNodes(child, map),
  );
  return map;
}

/** Builds the metadata/name signature used to recognize candidate moved nodes.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !node.
 */
function signature(node: DirectoryNode | undefined): string {
  if (!node) return "";

  /** Removes the workspace root prefix when comparing scanned and existing paths.
   * @param current Typed current input.
   * @returns string produced by the described calculation or render.
   */
  const relative = (current: DirectoryNode): string => {
    const extension =
      current.type === "file" && current.name.includes(".")
        ? (current.name.split(".").pop()?.toLowerCase() ?? "")
        : "";
    const children = current.children?.map(relative).sort().join(",") ?? "";
    return [current.type, extension, children].join("|");
  };
  return [
    node.type,
    node.type === "file" ? (node.name.split(".").pop()?.toLowerCase() ?? "") : "",
    node.type === "folder" ? relative(node) : "",
  ].join("::");
}

/** Computes added, removed and recognized moved paths between complete trees without publishing a partial scan.
 * @param oldTree Typed oldTree input.
 * @param newTree Typed newTree input.
 * @returns WorkspaceRescanDiff produced by the described calculation or render.
 */
export function computeWorkspaceRescanDiff(
  oldTree: DirectoryNode | null,
  newTree: DirectoryNode | null,
): WorkspaceRescanDiff {
  const previous = collectNodes(oldTree);
  const next = collectNodes(newTree);
  const added: string[] = [];
  const removed: string[] = [];
  const typeChanged: WorkspaceRescanDiff["typeChanged"] = [];
  next.forEach(
    /** Runs the next.forEach; delegates to previous.get, added.push, typeChanged.push. Inputs: node, path. Returns: void; effect only. Guards: !oldNode; oldNode.type !== node.type. */ (
      node,
      path,
    ) => {
      const oldNode = previous.get(path);
      if (!oldNode) added.push(path);
      else if (oldNode.type !== node.type)
        typeChanged.push({ path, from: oldNode.type, to: node.type });
    },
  );
  previous.forEach(
    /** Runs the previous.forEach; delegates to next.has, removed.push. Inputs: _node, path. Returns: void; effect only. Guards: !next.has(path). */ (
      _node,
      path,
    ) => {
      if (!next.has(path)) removed.push(path);
    },
  );
  const removedSignatures = new Map<string, string[]>();
  const addedSignatures = new Map<string, string[]>();
  removed.forEach(
    /** Runs the removed.forEach; produces removedSignatures.set(signature(previous.get(path)), [...(removedSignatures.get(signature(previous.get(path))) ?? []), path]). Inputs: path. Returns: Map<string, string[]>. */ (
      path,
    ) =>
      removedSignatures.set(signature(previous.get(path)), [
        ...(removedSignatures.get(signature(previous.get(path))) ?? []),
        path,
      ]),
  );
  added.forEach(
    /** Runs the added.forEach; produces addedSignatures.set(signature(next.get(path)), [...(addedSignatures.get(signature(next.get(path))) ?? []), path]). Inputs: path. Returns: Map<string, string[]>. */ (
      path,
    ) =>
      addedSignatures.set(signature(next.get(path)), [
        ...(addedSignatures.get(signature(next.get(path))) ?? []),
        path,
      ]),
  );
  const moved: WorkspaceRescanDiff["moved"] = [];
  removedSignatures.forEach(
    /** Runs the removedSignatures.forEach; delegates to addedSignatures.get, moved.push. Inputs: oldPaths, key. Returns: void; effect only. Guards: key && oldPaths.length === 1 && newPaths.length === 1. */ (
      oldPaths,
      key,
    ) => {
      const newPaths = addedSignatures.get(key) ?? [];
      if (key && oldPaths.length === 1 && newPaths.length === 1)
        moved.push({ from: oldPaths[0], to: newPaths[0] });
    },
  );
  const movedFrom = new Set(
    moved.map(
      /** Runs the moved.map; produces item.from. Inputs: item. Returns: string. */ (item) =>
        item.from,
    ),
  );
  const movedTo = new Set(
    moved.map(
      /** Runs the moved.map; produces item.to. Inputs: item. Returns: string. */ (item) => item.to,
    ),
  );
  return {
    added: added.filter(
      /** Runs the added.filter; produces !movedTo.has(path). Inputs: path. Returns: boolean. */ (
        path,
      ) => !movedTo.has(path),
    ),
    removed: removed.filter(
      /** Runs the removed.filter; produces !movedFrom.has(path). Inputs: path. Returns: boolean. */ (
        path,
      ) => !movedFrom.has(path),
    ),
    moved,
    typeChanged,
  };
}
