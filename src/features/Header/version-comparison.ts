import type { HeaderVersionSnapshot, VersionComparison } from "features/Header/Header.d";
import type { DirectoryNode } from "state/application-store";

/** Indexes nodes by path for rescan comparison.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns Map<string, DirectoryNode> produced by the described calculation or render.
 */
function collectNodes(root: DirectoryNode): Map<string, DirectoryNode> {
  const nodes = new Map<string, DirectoryNode>();

  /** Implements visit within features/Header/version-comparison; delegates to nodes.set, node.children?.forEach.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   */
  const visit = (node: DirectoryNode): void => {
    nodes.set(node.path, node);
    node.children?.forEach(visit);
  };
  visit(root);
  return nodes;
}

/** Builds the metadata/name signature used to recognize candidate moved nodes.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @returns string produced by the described calculation or render.
 */
function signature(node: DirectoryNode): string {
  const extension =
    node.type === "file" && node.name.includes(".")
      ? (node.name.split(".").pop()?.toLowerCase() ?? "")
      : "";
  return JSON.stringify({ type: node.type, extension });
}

/** Compares independently owned version trees by paths and metadata to report structural, documentation, layer and content-tag differences.
 * @param before Typed before input.
 * @param after Typed after input.
 * @returns VersionComparison produced by the described calculation or render.
 * @remarks Branches on !previous; previous.type !== next.type; (previous.description ?? "") !== (next.description ?? "") || (previous.purpose ?? "") !==….
 */
export function compareVersions(
  before: HeaderVersionSnapshot,
  after: HeaderVersionSnapshot,
): VersionComparison {
  const beforeNodes = collectNodes(before.treeData);
  const afterNodes = collectNodes(after.treeData);
  const added = [...afterNodes.keys()].filter(
    /** Runs the [...afterNodes.keys()].filter; produces !beforeNodes.has(path). Inputs: path. Returns: boolean. */ (
      path,
    ) => !beforeNodes.has(path),
  );
  const removed = [...beforeNodes.keys()].filter(
    /** Runs the [...beforeNodes.keys()].filter; produces !afterNodes.has(path). Inputs: path. Returns: boolean. */ (
      path,
    ) => !afterNodes.has(path),
  );
  const documentation: string[] = [];
  const layers: VersionComparison["layers"] = [];
  const contentTags: VersionComparison["contentTags"] = [];
  const nodeTypes: VersionComparison["nodeTypes"] = [];

  for (const [path, next] of afterNodes) {
    const previous = beforeNodes.get(path);
    if (!previous) continue;
    if (previous.type !== next.type) {
      nodeTypes.push({ path, from: previous.type, to: next.type });
      continue;
    }
    if (
      (previous.description ?? "") !== (next.description ?? "") ||
      (previous.purpose ?? "") !== (next.purpose ?? "")
    )
      documentation.push(path);
    if ((previous.layer ?? "") !== (next.layer ?? ""))
      layers.push({ path, from: previous.layer || "Unassigned", to: next.layer || "Unassigned" });
    const previousTags = previous.contentTags ?? [];
    const nextTags = next.contentTags ?? [];
    if (JSON.stringify(previousTags) !== JSON.stringify(nextTags))
      contentTags.push({ path, from: [...previousTags], to: [...nextTags] });
  }

  const removedBySignature = new Map<string, string[]>();
  const addedBySignature = new Map<string, string[]>();
  removed.forEach(
    /** Runs the removed.forEach; delegates to signature, beforeNodes.get, removedBySignature.set, removedBySignature.get. Inputs: path. Returns: void; effect only. */ (
      path,
    ) => {
      const key = signature(beforeNodes.get(path)!);
      removedBySignature.set(key, [...(removedBySignature.get(key) ?? []), path]);
    },
  );
  added.forEach(
    /** Runs the added.forEach; delegates to signature, afterNodes.get, addedBySignature.set, addedBySignature.get. Inputs: path. Returns: void; effect only. */ (
      path,
    ) => {
      const key = signature(afterNodes.get(path)!);
      addedBySignature.set(key, [...(addedBySignature.get(key) ?? []), path]);
    },
  );
  const moved: VersionComparison["moved"] = [];
  removedBySignature.forEach(
    /** Runs the removedBySignature.forEach; delegates to addedBySignature.get, moved.push. Inputs: oldPaths, key. Returns: void; effect only. Guards: oldPaths.length === 1 && newPaths.length === 1. */ (
      oldPaths,
      key,
    ) => {
      const newPaths = addedBySignature.get(key) ?? [];
      if (oldPaths.length === 1 && newPaths.length === 1)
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
    documentation,
    layers,
    contentTags,
    nodeTypes,
  };
}
