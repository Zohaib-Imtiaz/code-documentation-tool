import {
  getWorkspaceFolderPaths,
  getWorkspaceTreeCount,
  getWorkspaceTreeIndex,
  replaceWorkspaceTreeBranch,
} from "core/WorkspaceTree/workspace-tree-index";
import type {
  AddWorkspaceTreeNodeInput,
  UpdateWorkspaceTreeNodeInput,
  WorkspaceTreeMutation,
} from "core/WorkspaceTree/WorkspaceTree.d";
import type { DirectoryNode } from "state/application-store";

/** Finds a node by path through the lazily built immutable-root index.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param path Root-relative node or asset path used by this operation.
 * @returns DirectoryNode | null produced by the described calculation or render.
 */
export function findWorkspaceTreeNode(
  root: DirectoryNode | null,
  path: string | null,
): DirectoryNode | null {
  return root && path
    ? path === root.path
      ? root
      : (getWorkspaceTreeIndex(root).nodes.get(path) ?? null)
    : null;
}

/** Returns the cached complete subtree node count, including the root.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns number produced by the described calculation or render.
 */
export function countWorkspaceTreeNodes(root: DirectoryNode | null): number {
  return root ? getWorkspaceTreeCount(root) : 0;
}

/** Returns cached folder paths without eagerly building a per-file lookup index.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns string[] produced by the described calculation or render.
 */
export function collectWorkspaceFolderPaths(root: DirectoryNode | null): string[] {
  return root ? [...getWorkspaceFolderPaths(root)] : [];
}

/** Checks a proposed node name for emptiness, separators and unsupported path characters.
 * @param name Typed name input.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !trimmed; trimmed.includes("/") || trimmed.includes("\\"); trimmed === "." || trimmed === "..".
 * @throws new Error("Enter a file or folder name."); new Error("Node names cannot contain path separators."); new Error("Enter a valid node name.")
 */
function validateNodeName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Enter a file or folder name.");
  if (trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error("Node names cannot contain path separators.");
  }
  if (trimmed === "." || trimmed === "..") throw new Error("Enter a valid node name.");
  return trimmed;
}

/** Rewrites paths throughout an owned renamed subtree while retaining unaffected branch identities elsewhere.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @param previousPath Typed previousPath input.
 * @param nextPath Typed nextPath input.
 * @returns DirectoryNode produced by the described calculation or render.
 */
function renameSubtree(node: DirectoryNode, previousPath: string, nextPath: string): DirectoryNode {
  return {
    ...node,
    path:
      node.path === previousPath ? nextPath : `${nextPath}${node.path.slice(previousPath.length)}`,
    ...(node.children
      ? {
          children: node.children.map(
            /** Runs the node.children.map; produces renameSubtree(child, previousPath, nextPath). Inputs: child. Returns: DirectoryNode. */ (
              child,
            ) => renameSubtree(child, previousPath, nextPath),
          ),
        }
      : {}),
  };
}

/** Validates the target folder and duplicate names, inserts a fresh node and returns an immutable changed tree with its selection path.
 * @param currentTree Typed currentTree input.
 * @param input Validated command input or unknown external data to validate before use.
 * @param fallbackLayer Typed fallbackLayer input; defaults to "".
 * @returns WorkspaceTreeMutation produced by the described calculation or render.
 * @remarks Branches on !currentTree; !parent || parent.type !== "folder"; (parent.children ?? []).some((child) => child.name.toLowerCase() === name.toLowerCase()).
 * @throws new Error("Load or connect a workspace before adding a node."); new Error("Select a valid target folder."); new Error(`A node named '${name}' already exists in '${parent.path}'.`)
 */
export function addWorkspaceTreeNode(
  currentTree: DirectoryNode | null,
  input: AddWorkspaceTreeNodeInput,
  fallbackLayer = "",
): WorkspaceTreeMutation {
  if (!currentTree) throw new Error("Load or connect a workspace before adding a node.");
  const name = validateNodeName(input.name);
  const parent = findWorkspaceTreeNode(currentTree, input.targetPath);
  if (!parent || parent.type !== "folder") throw new Error("Select a valid target folder.");
  if (
    (parent.children ?? []).some(
      /** Runs the (parent.children ?? []).some; produces child.name.toLowerCase() === name.toLowerCase(). Inputs: child. Returns: boolean. */ (
        child,
      ) => child.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error(`A node named '${name}' already exists in '${parent.path}'.`);
  }
  const path = `${parent.path}/${name}`;
  const node: DirectoryNode = {
    name,
    type: input.type,
    path,
    layer: input.layer || fallbackLayer,
    contentTags: [...(input.contentTags ?? [])],
    description: input.description?.trim() || "User created item.",
    purpose: input.purpose?.trim() || "Dynamic workspace node.",
    ...(input.type === "folder" ? { children: [] } : {}),
  };
  const nextParent = { ...parent, children: [...(parent.children ?? []), node] };
  const tree = replaceWorkspaceTreeBranch(currentTree, parent.path, nextParent);
  return { tree, selectedPath: path, affectedPath: parent.path };
}

/** Validates edited names/tags, rewrites renamed descendant paths and replaces only the affected ancestor chain.
 * @param currentTree Typed currentTree input.
 * @param selectedPath Typed selectedPath input.
 * @param input Validated command input or unknown external data to validate before use.
 * @param validLayers Typed validLayers input.
 * @param validContentTags Typed validContentTags input.
 * @returns WorkspaceTreeMutation produced by the described calculation or render.
 * @remarks Branches on !currentTree || !selectedPath; !node; parent?.children?.some((child) => child.path !== selectedPath && child.name.toLowerCase()…. Assignments: node.name, node.layer, node.contentTags, node.description, node.purpose.
 * @throws new Error("Select a workspace node to edit."); new Error("The selected workspace node no longer exists."); new Error(`A node named '${name}' already exists in '${parent.path}'.`)
 */
export function updateWorkspaceTreeNode(
  currentTree: DirectoryNode | null,
  selectedPath: string | null,
  input: UpdateWorkspaceTreeNodeInput,
  validLayers: ReadonlySet<string>,
  validContentTags: ReadonlySet<string>,
): WorkspaceTreeMutation {
  if (!currentTree || !selectedPath) throw new Error("Select a workspace node to edit.");
  const name = validateNodeName(input.name);
  const before = findWorkspaceTreeNode(currentTree, selectedPath);
  const node = before ? { ...before } : null;
  if (!node) throw new Error("The selected workspace node no longer exists.");

  const parentPath = selectedPath.includes("/")
    ? selectedPath.slice(0, selectedPath.lastIndexOf("/"))
    : "";
  const parent = parentPath ? findWorkspaceTreeNode(currentTree, parentPath) : null;
  if (
    parent?.children?.some(
      /** Runs the parent?.children?.some; produces child.path !== selectedPath && child.name.toLowerCase() === name.toLowerCase(). Inputs: child. Returns: boolean. */ (
        child,
      ) => child.path !== selectedPath && child.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error(`A node named '${name}' already exists in '${parent.path}'.`);
  }

  const nextPath = parentPath ? `${parentPath}/${name}` : name;
  const previousPath = node.path;
  node.name = name;
  node.layer = validLayers.has(input.layer) ? input.layer : "";
  node.contentTags = [
    ...new Set(
      input.contentTags.filter(
        /** Runs the input.contentTags.filter; produces validContentTags.has(tag). Inputs: tag. Returns: boolean. */ (
          tag,
        ) => validContentTags.has(tag),
      ),
    ),
  ];
  node.description = input.description;
  node.purpose = input.purpose;
  const updated = nextPath !== previousPath ? renameSubtree(node, previousPath, nextPath) : node;
  const tree = replaceWorkspaceTreeBranch(currentTree, selectedPath, updated);
  return { tree, selectedPath: nextPath, affectedPath: previousPath };
}

/** Removes a non-root node immutably and returns a valid surviving selection.
 * @param currentTree Typed currentTree input.
 * @param selectedPath Typed selectedPath input.
 * @returns WorkspaceTreeMutation produced by the described calculation or render.
 * @remarks Branches on !currentTree || !selectedPath; currentTree.path === selectedPath; !parent?.children.
 * @throws new Error("Select a workspace node to delete."); new Error("The root workspace node cannot be deleted."); new Error("The selected workspace node no longer exists.")
 */
export function deleteWorkspaceTreeNode(
  currentTree: DirectoryNode | null,
  selectedPath: string | null,
): WorkspaceTreeMutation {
  if (!currentTree || !selectedPath) throw new Error("Select a workspace node to delete.");
  if (currentTree.path === selectedPath)
    throw new Error("The root workspace node cannot be deleted.");
  const parentPath = selectedPath.slice(0, selectedPath.lastIndexOf("/"));
  const parent = findWorkspaceTreeNode(currentTree, parentPath);
  if (!parent?.children) throw new Error("The selected workspace node no longer exists.");
  const nextChildren = parent.children.filter(
    /** Runs the parent.children.filter; produces child.path !== selectedPath. Inputs: child. Returns: boolean. */ (
      child,
    ) => child.path !== selectedPath,
  );
  if (nextChildren.length === parent.children.length)
    throw new Error("The selected workspace node no longer exists.");
  const tree = replaceWorkspaceTreeBranch(currentTree, selectedPath, null);
  return { tree, selectedPath: parent.path || tree.path, affectedPath: selectedPath };
}

/** Builds a batch expansion map using cached folder paths.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param expanded Typed expanded input.
 * @returns Record<string, boolean> produced by the described calculation or render.
 */
export function setWorkspaceFoldersExpanded(
  root: DirectoryNode | null,
  expanded: boolean,
): Record<string, boolean> {
  return Object.fromEntries(
    collectWorkspaceFolderPaths(root).map(
      /** Runs the collectWorkspaceFolderPaths(root).map; produces [path, expanded]. Inputs: path. Returns: [string, boolean]. */ (
        path,
      ) => [path, expanded],
    ),
  );
}

/** Retains expansion entries only for surviving folder paths.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param expandedFolders Typed expandedFolders input.
 * @returns Record<string, boolean> produced by the described calculation or render.
 */
export function removeInvalidExpandedPaths(
  root: DirectoryNode | null,
  expandedFolders: Readonly<Record<string, boolean>>,
): Record<string, boolean> {
  const valid = new Set(collectWorkspaceFolderPaths(root));
  return Object.fromEntries(
    Object.entries(expandedFolders).filter(
      /** Runs the Object.entries(expandedFolders).filter; produces valid.has(path). Inputs: argument1. Returns: boolean. */ ([
        path,
      ]) => valid.has(path),
    ),
  );
}
