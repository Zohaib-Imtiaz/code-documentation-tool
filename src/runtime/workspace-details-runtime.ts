import { getDocumentationWarningState } from "core/Documentation/Documentation";
import {
  deleteWorkspaceTreeNode,
  findWorkspaceTreeNode,
  removeInvalidExpandedPaths,
  updateWorkspaceTreeNode,
} from "core/WorkspaceTree/WorkspaceTree";
import type { DetailsDraft, DetailsFilePreview, DetailsSnapshot } from "features/Details/Details.d";
import { getConnectedRootDirectory, getConnectionRevision } from "filesystem/browser-filesystem";
import {
  appendApplicationLog,
  showApplicationConfirm,
  showApplicationNotice,
} from "runtime/feedback-controller";
import type { CommitWorkspaceTree } from "runtime/workspace-tree-runtime";
import { applicationStore, setApplicationState } from "state/application-store";

const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "svg",
  "webp",
  "ico",
  "bmp",
  "avif",
]);
const UNSUPPORTED_EXTENSIONS = new Set([
  "pdf",
  "zip",
  "tar",
  "gz",
  "7z",
  "rar",
  "exe",
  "dll",
  "so",
  "dylib",
  "db",
  "sqlite",
  "bin",
  "iso",
  "dmg",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "mp3",
  "mp4",
  "avi",
  "mov",
  "wav",
  "wasm",
  "ttf",
  "woff",
  "woff2",
  "eot",
]);

export class WorkspaceDetailsRuntime {
  private activeObjectUrl: string | null = null;
  private previewGeneration = 0;

  /** Constructs WorkspaceDetailsRuntime and initializes its owned resources and collaborators; construction does not imply automatic persistence.
   * @param commitTree Typed commitTree input.
   * @returns WorkspaceDetailsRuntime produced by the described calculation or render.
   */
  public constructor(private readonly commitTree: CommitWorkspaceTree) {}

  /** Implements getSnapshot within runtime/workspace-details-runtime; produces { node, hasWorkspace: Boolean(state.tree.treeData), hasDisk: Boolean(getConnectedRootDirectory()), isRoot: Boolean(node && node.path === state.tree.treeData?.p….
   * @returns DetailsSnapshot produced by the described calculation or render.
   */
  public getSnapshot = (): DetailsSnapshot => {
    const state = applicationStore.getSnapshot();
    const node = findWorkspaceTreeNode(state.tree.treeData, state.tree.selectedPath);
    const configuration = state.workspace.configuration;
    const warnings = getDocumentationWarningState(node);
    return {
      node,
      hasWorkspace: Boolean(state.tree.treeData),
      hasDisk: Boolean(getConnectedRootDirectory()),
      isRoot: Boolean(node && node.path === state.tree.treeData?.path),
      layers: Object.entries(configuration.layers).map(
        /** Runs the Object.entries(configuration.layers).map; produces ({ value, label: value, color }). Inputs: argument1. Returns: { value: string; label: string; color: string; }. */ ([
          value,
          color,
        ]) => ({ value, label: value, color }),
      ),
      contentTags: Object.entries(configuration.contentTags).map(
        /** Runs the Object.entries(configuration.contentTags).map; produces ({ value, label: value, color }). Inputs: argument1. Returns: { value: string; label: string; color: string; }. */ ([
          value,
          color,
        ]) => ({ value, label: value, color }),
      ),
      descriptionWarning: warnings.descriptionWarning || undefined,
      purposeWarning: warnings.purposeWarning || undefined,
    };
  };

  /** Implements save within runtime/workspace-details-runtime; delegates to applicationStore.getSnapshot, findWorkspaceTreeNode, updateWorkspaceTreeNode, Object.keys, Object.fromEntries.
   * @param draft Typed draft input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !before.
   */
  public save = (draft: DetailsDraft): void => {
    const state = applicationStore.getSnapshot();
    const before = findWorkspaceTreeNode(state.tree.treeData, state.tree.selectedPath);
    if (!before) return;
    const mutation = updateWorkspaceTreeNode(
      state.tree.treeData,
      state.tree.selectedPath,
      draft,
      new Set(Object.keys(state.workspace.configuration.layers)),
      new Set(Object.keys(state.workspace.configuration.contentTags)),
    );
    const renamed = mutation.selectedPath !== state.tree.selectedPath;
    const expandedFolders = Object.fromEntries(
      Object.entries(state.tree.expandedFolders).map(
        /** Runs the Object.entries(state.tree.expandedFolders).map; produces [ renamed && state.tree.selectedPath && (path === state.tree.selectedPath || path.startsWith(`${state.tree.selectedPath}/`)) ? `${mutation.selectedPath}${path.…. Inputs: argument1. Returns: [string, boolean]. */ ([
          path,
          expanded,
        ]) => [
          renamed &&
          state.tree.selectedPath &&
          (path === state.tree.selectedPath || path.startsWith(`${state.tree.selectedPath}/`))
            ? `${mutation.selectedPath}${path.slice(state.tree.selectedPath.length)}`
            : path,
          expanded,
        ],
      ),
    );
    this.commitTree(mutation.tree, {
      selectedPath: mutation.selectedPath,
      expandedFolders,
      focusRootPath:
        state.tree.focusRootPath === state.tree.selectedPath
          ? mutation.selectedPath
          : state.tree.focusRootPath,
      markUnsaved: true,
    });
    appendApplicationLog(
      renamed
        ? `Renamed '${before.name}' to '${draft.name.trim()}'. Path updated to '${mutation.selectedPath}'.`
        : `Updated documentation details for '${before.name}'.`,
    );
  };

  /** Confirms deletion, protects the root and revalidates tree identity plus workspace generation before applying an immutable in-memory deletion.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on !selectedPath || !state.tree.treeData; selectedPath === state.tree.treeData.path; !confirmed. Awaited work: showApplicationConfirm({ message: `Delete ${selectedPath}? This change is in-memory until….
   */
  public deleteSelected = async (): Promise<void> => {
    const revision = getConnectionRevision();
    const state = applicationStore.getSnapshot();
    const selectedPath = state.tree.selectedPath;
    if (!selectedPath || !state.tree.treeData) return;
    if (selectedPath === state.tree.treeData.path) {
      showApplicationNotice({
        title: "Cannot delete root",
        message: "The root workspace node cannot be deleted.",
      });
      return;
    }
    const confirmed = await showApplicationConfirm({
      message: `Delete ${selectedPath}? This change is in-memory until you save a new version.`,
      title: "Delete workspace node?",
      confirmLabel: "Delete node",
      confirmIcon: "trash",
    });
    if (!confirmed) return;
    if (
      revision !== getConnectionRevision() ||
      state.tree.treeData !== applicationStore.getSnapshot().tree.treeData
    ) {
      showApplicationNotice({
        title: "Workspace changed",
        message:
          "The workspace changed while deletion was being confirmed. Review the node and try again; no data was deleted.",
      });
      return;
    }
    const mutation = deleteWorkspaceTreeNode(state.tree.treeData, selectedPath);
    this.commitTree(mutation.tree, {
      selectedPath: mutation.selectedPath,
      expandedFolders: removeInvalidExpandedPaths(mutation.tree, state.tree.expandedFolders),
      focusRootPath:
        state.tree.focusRootPath &&
        (state.tree.focusRootPath === selectedPath ||
          state.tree.focusRootPath.startsWith(`${selectedPath}/`))
          ? null
          : state.tree.focusRootPath,
      markUnsaved: true,
    });
    appendApplicationLog(`Deleted node '${selectedPath}'.`);
  };

  /** Increments the Details edit request so the subscribed feature opens editing for the current selection.
   * @returns No return value; applies the described interaction or side effect.
   */
  public requestEdit = (): void => {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, detailsEditRequestId: previous.ui.detailsEditRequestId + 1 }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        ui: { ...previous.ui, detailsEditRequestId: previous.ui.detailsEditRequestId + 1 },
      }),
    );
  };

  /** Copies the selected path through the clipboard API; when clipboard access fails the path is displayed for manual copying.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on !path. Awaited work: navigator.clipboard.writeText(path).
   */
  public copySelectedPath = async (): Promise<void> => {
    const path = applicationStore.getSnapshot().tree.selectedPath;
    if (!path) return;
    try {
      await navigator.clipboard.writeText(path);
      showApplicationNotice({
        title: "Path copied",
        message: `Copied path to clipboard:\n${path}`,
      });
    } catch {
      showApplicationNotice({ title: "Path", message: path });
    }
  };

  /** Reads a bounded text or image preview with request-generation and connection guards; stale reads cannot publish URLs, and disk errors return a visible preview error.
   * @param path Root-relative node or asset path used by this operation.
   * @returns Promise of DetailsFilePreview; rejection follows the stated failure/guard contract.
   * @remarks Branches on !node || node.type !== "file" || !root; !isCurrent(); IMAGE_EXTENSIONS.has(extension) || file.type.startsWith("image/"). Awaited work: this.readWorkspaceFile(root, node.path); file.slice(0, 1024).arrayBuffer(); file.text(). Assignments: this.activeObjectUrl.
   */
  public getFilePreview = async (path: string): Promise<DetailsFilePreview> => {
    this.releaseFilePreview();
    const generation = this.previewGeneration,
      revision = getConnectionRevision();

    /** Implements isCurrent within runtime/workspace-details-runtime; produces generation === this.previewGeneration && revision === getConnectionRevision().
     * @returns boolean produced by the described calculation or render.
     */
    const isCurrent = (): boolean =>
      generation === this.previewGeneration && revision === getConnectionRevision();
    const state = applicationStore.getSnapshot();
    const node = findWorkspaceTreeNode(state.tree.treeData, path);
    const root = getConnectedRootDirectory();
    if (!node || node.type !== "file" || !root) return { kind: "none" };
    try {
      const file = await this.readWorkspaceFile(root, node.path);
      if (!isCurrent()) return { kind: "none" };
      const extension = node.name.includes(".")
        ? (node.name.split(".").pop()?.toLowerCase() ?? "")
        : "";
      if (IMAGE_EXTENSIONS.has(extension) || file.type.startsWith("image/")) {
        this.activeObjectUrl = URL.createObjectURL(file);
        return { kind: "image", url: this.activeObjectUrl, name: node.name };
      }
      if (UNSUPPORTED_EXTENSIONS.has(extension))
        return {
          kind: "unsupported",
          icon: "package",
          title: "Preview Unavailable",
          message: `.${extension.toUpperCase()} files cannot be previewed in live text mode.`,
        };
      if (file.size > 300_000)
        return {
          kind: "unsupported",
          icon: "warning",
          title: `Large File Size (${(file.size / 1024).toFixed(1)} KB)`,
          message: "File exceeds the text preview threshold.",
        };
      const bytes = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
      if (!isCurrent()) return { kind: "none" };
      if (
        bytes.some(
          /** Runs the bytes.some; produces byte === 0. Inputs: byte. Returns: boolean. */ (byte) =>
            byte === 0,
        )
      )
        return {
          kind: "unsupported",
          icon: "file",
          title: "Binary File Detected",
          message: "This file type is unsupported for text preview.",
        };
      const text = await file.text();
      if (!isCurrent()) return { kind: "none" };
      return text.trim() ? { kind: "text", text } : { kind: "empty" };
    } catch {
      return {
        kind: "error",
        message: "Could not read the file from the connected workspace disk.",
      };
    }
  };

  /** Invalidates outstanding preview requests and revokes the currently owned image URL.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !this.activeObjectUrl. Assignments: this.previewGeneration, this.activeObjectUrl.
   */
  public releaseFilePreview = (): void => {
    this.previewGeneration += 1;
    if (!this.activeObjectUrl) return;
    URL.revokeObjectURL(this.activeObjectUrl);
    this.activeObjectUrl = null;
  };

  /** Reads the selected disk file and starts a browser download; invalid selections produce a notice and read failures propagate to the feature’s async feedback.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on !node || node.type !== "file" || !root. Awaited work: this.readWorkspaceFile(root, node.path). Assignments: anchor.href, anchor.download.
   */
  public downloadSelectedFile = async (): Promise<void> => {
    const state = applicationStore.getSnapshot();
    const node = findWorkspaceTreeNode(state.tree.treeData, state.tree.selectedPath);
    const root = getConnectedRootDirectory();
    if (!node || node.type !== "file" || !root) {
      showApplicationNotice({
        title: "Download unavailable",
        message: "Select a file while a workspace disk is connected.",
      });
      return;
    }
    const file = await this.readWorkspaceFile(root, node.path);
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    window.setTimeout(
      /** Runs the window.setTimeout callback; produces URL.revokeObjectURL(url). No arguments. Returns: void; effect only. */ () =>
        URL.revokeObjectURL(url),
      0,
    );
  };

  /** Traverses the selected root-relative node path and returns its current file; invalid paths or access failures reject.
   * @param root Workspace root or authorized directory captured by the caller.
   * @param path Root-relative node or asset path used by this operation.
   * @returns Promise of File; rejection follows the stated failure/guard contract.
   * @remarks Branches on part; !name. Awaited work: directory.getDirectoryHandle(part); directory.getFileHandle(name). Assignments: index, directory.
   * @throws new Error("The selected file path is invalid.")
   */
  private async readWorkspaceFile(root: FileSystemDirectoryHandle, path: string): Promise<File> {
    const parts = path.split("/").slice(1);
    let directory = root;
    for (let index = 0; index < parts.length - 1; index += 1) {
      const part = parts[index];
      if (part) directory = await directory.getDirectoryHandle(part);
    }
    const name = parts.at(-1);
    if (!name) throw new Error("The selected file path is invalid.");
    return (await directory.getFileHandle(name)).getFile();
  }
}
