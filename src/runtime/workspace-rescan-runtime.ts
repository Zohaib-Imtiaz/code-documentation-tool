import type { WorkspaceScanSettings } from "core/Workspace/Workspace";
import { computeWorkspaceRescanDiff } from "core/Workspace/workspace-rescan";
import { mergePreservingMetadata } from "core/Workspace/workspace-rescan-metadata";
import { normalizeWorkspaceMetadata } from "core/Workspace/Workspace.configuration";
import {
  findWorkspaceTreeNode,
  removeInvalidExpandedPaths,
} from "core/WorkspaceTree/WorkspaceTree";
import { getConnectedRootDirectory, getConnectionRevision } from "filesystem/browser-filesystem";
import {
  appendApplicationLog,
  runApplicationAction,
  showApplicationNotice,
} from "runtime/feedback-controller";
import { saveWorkspaceConfiguration } from "runtime/settings-runtime";
import type { WorkspaceRescanDependencies } from "runtime/workspace-rescan-runtime.d";
import { updateWorkspace } from "runtime/workspace-state";
import type { DirectoryNode } from "state/application-store";
import { applicationStore } from "state/application-store";
export class WorkspaceRescanRuntime {
  private pendingScannedTree: DirectoryNode | null = null;
  private pendingRevision = -1;
  private reviewedTree: DirectoryNode | null = null;
  private scanController: AbortController | null = null;
  /** Captures scan and publication ports without starting filesystem work.
   * @param dependencies Workspace-owned scanner, commit command and watcher lifecycle.
   * @returns A review controller with independently cancellable scan ownership.
   */
  constructor(private readonly dependencies: WorkspaceRescanDependencies) {}
  /** Discards uncommitted review data when its owner disconnects or is disposed.
   * @returns No value; aborts owned enumeration and releases the pending tree.
   */
  public cancel(): void {
    this.scanController?.abort();
    this.pendingScannedTree = null;
  }

  /** Starts an explicit scan review for the current directory without publishing a partial scanned tree.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on !getConnectedRootDirectory(). Awaited work: this.reviewScan().
   */
  public rescanWorkspace = async (): Promise<void> => {
    if (!getConnectedRootDirectory()) {
      showApplicationNotice({
        title: "Rescan unavailable",
        message: "No workspace disk is connected to rescan.",
      });
      return;
    }
    await this.reviewScan();
  };

  /** Applies the review’s scan options and rebuilds its differences through the same cancellable scan path.
   * @param settings Exclusion patterns and gitignore policy for rebuilding the current workspace scan review.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: this.reviewScan().
   */
  public rebuildScanFromModal = async (settings: WorkspaceScanSettings): Promise<void> => {
    updateWorkspace(
      /** Runs the updateWorkspace callback; produces ({ ...workspace, configuration: { ...workspace.configuration, ...settings } }). Inputs: workspace. Returns: the projected value described above. */ (
        workspace,
      ) => ({ ...workspace, configuration: { ...workspace.configuration, ...settings } }),
    );
    await this.reviewScan();
  };

  /** Cancels the previous review, scans the current directory and publishes differences only for its still-current controller and connection.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on revision !== getConnectionRevision() || controller.signal.aborted; controller.signal.aborted || revision !== getConnectionRevision(); this.scanController === controller. Awaited work: this.dependencies.scan(controller.signal). Assignments: this.scanController, this.pendingScannedTree, this.pendingRevision, this.reviewedTree.
   */
  private async reviewScan(): Promise<void> {
    this.dependencies.stopSync();
    this.scanController?.abort();
    const controller = new AbortController();
    this.scanController = controller;
    const revision = getConnectionRevision();
    this.pendingScannedTree = null;
    updateWorkspace(
      /** Runs the updateWorkspace callback; produces ({ ...workspace, syncStatus: "Syncing" }). Inputs: workspace. Returns: the projected value described above. */ (
        workspace,
      ) => ({ ...workspace, syncStatus: "Syncing" }),
    );
    try {
      const tree = await this.dependencies.scan(controller.signal);
      if (revision !== getConnectionRevision() || controller.signal.aborted) return;
      this.pendingScannedTree = tree;
      this.pendingRevision = revision;
      const current = applicationStore.getSnapshot();
      this.reviewedTree = current.tree.treeData;
      const settings = current.workspace.configuration;
      updateWorkspace(
        /** Runs the updateWorkspace callback; produces ({ ...workspace, syncStatus: "Review Changes", rescan: { scanExcludes: settings.scanExcludes, parseGitignore: settings.parseGitignore, diff: computeWorkspaceRe…. Inputs: workspace. Returns: the projected value described above. */ (
          workspace,
        ) => ({
          ...workspace,
          syncStatus: "Review Changes",
          rescan: {
            scanExcludes: settings.scanExcludes,
            parseGitignore: settings.parseGitignore,
            diff: computeWorkspaceRescanDiff(current.tree.treeData, tree),
          },
        }),
      );
    } catch (reason) {
      if (controller.signal.aborted || revision !== getConnectionRevision()) return;
      updateWorkspace(
        /** Runs the updateWorkspace callback; produces ({ ...workspace, syncStatus: "Sync Error" }). Inputs: workspace. Returns: the projected value described above. */ (
          workspace,
        ) => ({ ...workspace, syncStatus: "Sync Error" }),
      );
      showApplicationNotice({
        title: "Workspace scan failed",
        message: `${reason instanceof Error ? reason.message : String(reason)} No incomplete scan was applied. Retry Rescan & Sync.`,
      });
    } finally {
      if (this.scanController === controller) this.scanController = null;
    }
  }

  /** Revalidates a reviewed tree, preserves node metadata and applies complete scan differences in memory. Saves scan configuration with feedback and restarts polling.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !this.pendingScannedTree || !current.tree.treeData || this.pendingRevision !== getConnect…; this.reviewedTree !== current.tree.treeData. Assignments: this.reviewedTree, this.pendingScannedTree.
   */
  public applyRescanChanges = (): void => {
    const current = applicationStore.getSnapshot();
    if (
      !this.pendingScannedTree ||
      !current.tree.treeData ||
      this.pendingRevision !== getConnectionRevision()
    )
      return;
    if (this.reviewedTree !== current.tree.treeData) {
      this.reviewedTree = current.tree.treeData;
      const diff = computeWorkspaceRescanDiff(current.tree.treeData, this.pendingScannedTree);
      updateWorkspace(
        /** Runs the updateWorkspace callback; produces ({ ...workspace, rescan: workspace.rescan ? { ...workspace.rescan, diff } : null }). Inputs: workspace. Returns: the projected value described above. */ (
          workspace,
        ) => ({ ...workspace, rescan: workspace.rescan ? { ...workspace.rescan, diff } : null }),
      );
      showApplicationNotice({
        title: "Review updated differences",
        message:
          "The worktree changed while the scan was being reviewed. Check the refreshed differences before applying.",
      });
      return;
    }
    const tree = this.pendingScannedTree;
    const diff = computeWorkspaceRescanDiff(current.tree.treeData, tree);
    mergePreservingMetadata(tree, current.tree.treeData, diff);
    const normalizedCount = normalizeWorkspaceMetadata(current.workspace.configuration, tree);
    const selectedPath = findWorkspaceTreeNode(tree, current.tree.selectedPath)
      ? current.tree.selectedPath
      : tree.path;
    this.pendingScannedTree = null;
    this.dependencies.commit(tree, {
      selectedPath,
      expandedFolders: removeInvalidExpandedPaths(tree, current.tree.expandedFolders),
      focusRootPath: findWorkspaceTreeNode(tree, current.tree.focusRootPath)
        ? current.tree.focusRootPath
        : null,
      configuration: current.workspace.configuration,
      markUnsaved: true,
    });
    updateWorkspace(
      /** Runs the updateWorkspace callback; produces ({ ...workspace, rescan: null }). Inputs: workspace. Returns: the projected value described above. */ (
        workspace,
      ) => ({ ...workspace, rescan: null }),
    );
    void saveWorkspaceConfiguration().catch(
      /** Runs the promise catch continuation; produces showApplicationNotice({ title: "Scan settings could not be saved", message: String(reason) }). Inputs: reason. Returns: void; effect only. */ (
        reason: unknown,
      ) =>
        showApplicationNotice({
          title: "Scan settings could not be saved",
          message: String(reason),
        }),
    );
    void runApplicationAction(
      "Workspace watcher could not be started",
      /** Runs the runApplicationAction callback; produces this.dependencies.startSync(). No arguments. Returns: Promise<void>. */ () =>
        this.dependencies.startSync(),
    );
    appendApplicationLog(
      normalizedCount > 0
        ? `Rescanned and synced tree model (In-Memory). Reassigned ${normalizedCount} node(s) whose layer tag was no longer available. Preserved documentation/tag metadata for ${diff.moved.length} moved/renamed node(s). Unsaved overrides pending disk save.`
        : `Rescanned and synced tree model (In-Memory). Preserved documentation/tag metadata for ${diff.moved.length} moved/renamed node(s). Unsaved overrides pending disk save.`,
    );
  };

  /** Cancels scan review, discards pending scanned data and resumes watching the current workspace.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Assignments: this.pendingScannedTree.
   */
  public closeRescan = (): void => {
    this.scanController?.abort();
    this.pendingScannedTree = null;
    void runApplicationAction(
      "Workspace watcher could not be started",
      /** Runs the runApplicationAction callback; produces this.dependencies.startSync(). No arguments. Returns: Promise<void>. */ () =>
        this.dependencies.startSync(),
    );
    updateWorkspace(
      /** Runs the updateWorkspace callback; produces ({ ...workspace, rescan: null, syncStatus: workspace.hasUnsavedChanges ? "Changes Pending" : getConnectedRootDirectory() ? "Watching" : "Synced" }). Inputs: workspace. Returns: the projected value described above. */ (
        workspace,
      ) => ({
        ...workspace,
        rescan: null,
        syncStatus: workspace.hasUnsavedChanges
          ? "Changes Pending"
          : getConnectedRootDirectory()
            ? "Watching"
            : "Synced",
      }),
    );
  };
}
