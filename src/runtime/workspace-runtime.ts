import type { WorkspaceConfiguration, WorkspaceScanSettings } from "core/Workspace/Workspace";
import { assertWorkspaceReady } from "core/Workspace/Workspace";
import { computeWorkspaceRescanDiff } from "core/Workspace/workspace-rescan";
import { mergePreservingMetadata } from "core/Workspace/workspace-rescan-metadata";
import { normalizeWorkspaceMetadata } from "core/Workspace/Workspace.configuration";
import { buildWorkspaceIgnoreRules } from "core/Workspace/Workspace.ignore";
import { scanWorkspaceDirectory } from "core/Workspace/Workspace.scanner";
import {
  countWorkspaceTreeNodes,
  findWorkspaceTreeNode,
  removeInvalidExpandedPaths,
} from "core/WorkspaceTree/WorkspaceTree";
import {
  getConnectedRootDirectory,
  isMissingFile,
  readTextFile,
  subscribeConnectionChanges,
} from "filesystem/browser-filesystem";
import {
  createWorkspaceSyncController,
  fingerprintDirectoryStructure,
  type WorkspaceSyncStatus,
} from "filesystem/workspace-sync";
import { appendApplicationLog, showApplicationNotice } from "runtime/feedback-controller";
import { WorkspaceConnectionRuntime } from "runtime/workspace-connection-runtime";
import { WorkspaceDetailsRuntime } from "runtime/workspace-details-runtime";
import { WorkspaceRescanRuntime } from "runtime/workspace-rescan-runtime";
import { updateWorkspace } from "runtime/workspace-state";
import {
  WorkspaceTreeRuntime,
  type WorkspaceTreeCommitOptions,
} from "runtime/workspace-tree-runtime";
import type { DirectoryNode } from "state/application-store";
import { applicationStore, setApplicationState } from "state/application-store";

/** Makes an owned configuration snapshot for a scan so later UI edits cannot alter that scan’s options.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns WorkspaceConfiguration produced by the described calculation or render.
 */
function cloneConfiguration(configuration: WorkspaceConfiguration): WorkspaceConfiguration {
  return structuredClone(configuration);
}

export class WorkspaceRuntime {
  private readonly syncController = createWorkspaceSyncController<
    FileSystemDirectoryHandle,
    DirectoryNode
  >();
  private readonly treeRuntime = new WorkspaceTreeRuntime(
    /** Runs the local callback; produces this.commitWorkspaceTree(tree, options). Inputs: tree, options. Returns: void; effect only. */ (
      tree,
      options,
    ) => this.commitWorkspaceTree(tree, options),
  );
  private readonly detailsRuntime = new WorkspaceDetailsRuntime(
    /** Runs the local callback; produces this.commitWorkspaceTree(tree, options). Inputs: tree, options. Returns: void; effect only. */ (
      tree,
      options,
    ) => this.commitWorkspaceTree(tree, options),
  );

  private readonly rescanRuntime = new WorkspaceRescanRuntime({
    /** Scans with the workspace's current immutable configuration. Inputs: signal. Returns: a complete owned tree. */
    scan: (signal) => this.scanCurrentWorkspace(signal),
    /** Commits only a completed, reviewed tree. Inputs: tree and options. Returns: void. */
    commit: (tree, options) => this.commitWorkspaceTree(tree, options),
    /** Resumes the current directory watcher after review. Returns: completion. */
    startSync: () => this.startWorkspaceSync(),
    /** Stops polling while a manual review owns the directory scan. Returns: void. */
    stopSync: () => this.syncController.stop(),
  });
  public rescanWorkspace = this.rescanRuntime.rescanWorkspace;
  public rebuildScanFromModal = this.rescanRuntime.rebuildScanFromModal;
  public applyRescanChanges = this.rescanRuntime.applyRescanChanges;
  public closeRescan = this.rescanRuntime.closeRescan;

  private readonly connectionRuntime = new WorkspaceConnectionRuntime({
    /** Implements commitTree within runtime/workspace-runtime; produces this.commitWorkspaceTree(tree, options, true). Inputs: tree, options. Returns: void; effect only. */ commitTree:
      (tree, options) => this.commitWorkspaceTree(tree, options, true),
    /** Implements scan within runtime/workspace-runtime; produces this.scanCurrentWorkspace(signal). Inputs: signal. Returns: Promise<DirectoryNode>. */ scan: (
      signal,
    ) => this.scanCurrentWorkspace(signal),
    /** Implements startSync within runtime/workspace-runtime; produces this.startWorkspaceSync(). No arguments. Returns: Promise<void>. */ startSync:
      () => this.startWorkspaceSync(),
    /** Implements stopSync within runtime/workspace-runtime; produces this.stopWorkspaceSync(). No arguments. Returns: void; effect only. */ stopSync:
      () => this.stopWorkspaceSync(),
    /** Implements isWatching within runtime/workspace-runtime; produces this.syncController.isRunning(). No arguments. Returns: boolean. */ isWatching:
      () => this.syncController.isRunning(),
  });
  private readonly unsubscribeConnection: () => void;
  private syncErrorReported = false;

  /** Constructs WorkspaceRuntime and initializes its owned resources and collaborators; construction does not imply automatic persistence.
   * @returns WorkspaceRuntime produced by the described calculation or render.
   * @remarks Assignments: this.unsubscribeConnection.
   */
  public constructor() {
    this.unsubscribeConnection = subscribeConnectionChanges(
      /** Runs the subscribeConnectionChanges callback; delegates to this.syncController.stop, this.scanController?.abort. No arguments. Returns: void; effect only. Updates: this.pendingScannedTree. */ () => {
        this.syncController.stop();
        this.rescanRuntime.cancel();
      },
    );
  }

  /** Implements dispose within runtime/workspace-runtime; delegates to this.syncController.stop, this.scanController?.abort, this.unsubscribeConnection.
   * @returns No return value; applies the described interaction or side effect.
   */
  public dispose(): void {
    this.syncController.stop();
    this.rescanRuntime.cancel();
    this.unsubscribeConnection();
  }

  /** Keeps the old watcher alive during native picking, then transactionally binds and restores the new workspace or opens onboarding. Permission, validation and setup failures remain visible and recoverable.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   */
  public connectWorkspace = (): Promise<void> => this.connectionRuntime.connectWorkspace();

  /** Cancels idle onboarding by restoring its captured workspace; an in-flight initialization cannot be dismissed into a partial state.
   * @returns No return value; applies the described interaction or side effect.
   */
  public closeOnboarding = (): void => this.connectionRuntime.closeOnboarding();

  /** Updates the editable scan exclusions and gitignore policy in both onboarding and workspace configuration.
   * @param settings Exclusion patterns and gitignore policy for rebuilding the current workspace scan review.
   * @returns No return value; applies the described interaction or side effect.
   */
  public syncOnboardingScanSettings = (settings: WorkspaceScanSettings): void =>
    this.connectionRuntime.syncOnboardingScanSettings(settings);

  /** Builds the selected scanned, blank or sample workspace, persists setup before publication and guards binding ownership. Scan failures leave onboarding available for retry.
   * @param option Typed option input.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   */
  public chooseOnboardingOption = (option: "scan" | "blank" | "sample"): Promise<void> =>
    this.connectionRuntime.chooseOnboardingOption(option);

  /** Confirms replacing loaded data, guards stale confirmation and detaches disk watching before publishing the sample workspace.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   */
  public loadSampleProject = (): Promise<void> => this.connectionRuntime.loadSampleProject();

  /** Implements replaceWorkspaceTree within runtime/workspace-runtime; delegates to cloneConfiguration, applicationStore.getSnapshot, structuredClone, normalizeWorkspaceMetadata, this.commitWorkspaceTree.
   * @param tree Complete workspace root captured for this operation.
   * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on options.logEntry.
   */
  public replaceWorkspaceTree = (
    tree: DirectoryNode,
    options: { versionLabel?: string; logEntry?: string; markUnsaved?: boolean } = {},
  ): void => {
    const configuration = cloneConfiguration(
      applicationStore.getSnapshot().workspace.configuration,
    );
    const nextTree = structuredClone(tree);
    normalizeWorkspaceMetadata(configuration, nextTree);
    this.commitWorkspaceTree(nextTree, {
      selectedPath: nextTree.path,
      expandedFolders: { [nextTree.path]: true },
      focusRootPath: null,
      versionLabel: options.versionLabel,
      configuration,
      markUnsaved: options.markUnsaved ?? false,
    });
    if (options.logEntry) appendApplicationLog(options.logEntry);
  };

  public selectNode = this.treeRuntime.selectNode;
  public setKeyboardFocus = this.treeRuntime.setKeyboardFocus;
  public toggleFolder = this.treeRuntime.toggleFolder;
  public setAllFoldersExpanded = this.treeRuntime.setAllFoldersExpanded;
  public applySearch = this.treeRuntime.applySearch;
  public focusSelectedFolder = this.treeRuntime.focusSelectedFolder;
  public clearFocusMode = this.treeRuntime.clearFocusMode;
  public addNode = this.treeRuntime.addNode;
  public requestAddNode = this.treeRuntime.requestAddNode;

  public getDetailsSnapshot = this.detailsRuntime.getSnapshot;
  public saveDetails = this.detailsRuntime.save;
  public deleteSelected = this.detailsRuntime.deleteSelected;
  public requestDetailsEdit = this.detailsRuntime.requestEdit;
  public copySelectedPath = this.detailsRuntime.copySelectedPath;
  public getFilePreview = this.detailsRuntime.getFilePreview;
  public releaseFilePreview = this.detailsRuntime.releaseFilePreview;
  public downloadSelectedFile = this.detailsRuntime.downloadSelectedFile;

  /** Reads current scan options and optional .gitignore, then enumerates the connected directory with ignore rules and cancellation.
   * @param signal Optional cancellation signal; cancelled work must not publish a partial or stale result.
   * @returns Promise of DirectoryNode; rejection follows the stated failure/guard contract.
   * @remarks Branches on !root; configuration.parseGitignore; !isMissingFile(reason). Awaited work: readTextFile(root, ".gitignore"). Assignments: gitignore.
   * @throws new Error("Filesystem directory is not connected."); reason
   */
  public scanCurrentWorkspace = async (signal?: AbortSignal): Promise<DirectoryNode> => {
    const root = getConnectedRootDirectory();
    if (!root) throw new Error("Filesystem directory is not connected.");
    const configuration = cloneConfiguration(
      applicationStore.getSnapshot().workspace.configuration,
    );
    let gitignore = "";
    if (configuration.parseGitignore) {
      try {
        gitignore = await readTextFile(root, ".gitignore");
      } catch (reason) {
        if (!isMissingFile(reason)) throw reason;
      }
    }
    return scanWorkspaceDirectory(root, {
      configuration,
      signal,
      ignoreRules: buildWorkspaceIgnoreRules(configuration.scanExcludes, gitignore),
    });
  };

  /** Publishes a complete immutable tree and related selection/expansion/configuration state, updates counts and marks unsaved changes unless explicitly suppressed.
   * @param tree Complete workspace root captured for this operation.
   * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
   * @param initializing Typed initializing input; defaults to false.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !initializing.
   */
  private commitWorkspaceTree(
    tree: DirectoryNode | null,
    options: WorkspaceTreeCommitOptions = {},
    initializing = false,
  ): void {
    if (!initializing)
      assertWorkspaceReady(applicationStore.getSnapshot().workspace.connectionStatus);
    const nodeCount = countWorkspaceTreeNodes(tree);
    setApplicationState(
      /** Computes the next ApplicationState state from { ...previous, workspace: { ...previous.workspace, nodeCount, visibleNodeCount: nodeCount, versionLabel: options.versionLabel ?? previous.workspace.versionLabe…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => {
        const selectedPath =
          options.selectedPath === undefined ? previous.tree.selectedPath : options.selectedPath;
        return {
          ...previous,
          workspace: {
            ...previous.workspace,
            nodeCount,
            visibleNodeCount: nodeCount,
            versionLabel: options.versionLabel ?? previous.workspace.versionLabel,
            syncStatus:
              options.markUnsaved === false ? previous.workspace.syncStatus : "Changes Pending",
            hasUnsavedChanges:
              options.markUnsaved === false ? previous.workspace.hasUnsavedChanges : true,
            diskStatus: getConnectedRootDirectory() ? "Disk: Bound" : "Disk: Unbound",
            connectionStatus: getConnectedRootDirectory() ? "connected" : "unbound",
            rootName: tree?.name ?? getConnectedRootDirectory()?.name ?? null,
            configuration: options.configuration ?? previous.workspace.configuration,
          },
          tree: {
            ...previous.tree,
            treeData: tree,
            selectedPath,
            expandedFolders: options.expandedFolders ?? previous.tree.expandedFolders,
            focusRootPath:
              options.focusRootPath === undefined
                ? previous.tree.focusRootPath
                : options.focusRootPath,
            keyboardFocusPath: selectedPath,
          },
        };
      },
    );
  }

  /** Starts revision-owned polling with ignore-aware metadata fingerprints, complete scans and preserved node metadata; repeated failures produce one recoverable notice until watching resumes.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on !root. Awaited work: this.syncController.start({ rootHandle: root, intervalMs: 2500, scan: (signal) => this.sc….
   */
  private startWorkspaceSync = async (): Promise<void> => {
    const root = getConnectedRootDirectory();
    if (!root) return;
    await this.syncController.start({
      rootHandle: root,
      intervalMs: 2500,
      /** Implements scan within runtime/workspace-runtime; produces this.scanCurrentWorkspace(signal). Inputs: signal. Returns: Promise<DirectoryNode>. */ scan: (
        signal,
      ) => this.scanCurrentWorkspace(signal),
      /** Implements getTree within runtime/workspace-runtime; produces applicationStore.getSnapshot().tree.treeData. No arguments. Returns: DirectoryNode | null. */ getTree:
        () => applicationStore.getSnapshot().tree.treeData,
      /** Implements fingerprint within runtime/workspace-runtime; produces fingerprintDirectoryStructure(directory, { signal, ignoreRules: buildWorkspaceIgnoreRules(configuration.scanExcludes, gitignore) }). Inputs: directory, signal. Returns: Promise<string>. Guards: configuration.parseGitignore; !isMissingFile(reason). Updates: gitignore. Awaits: readTextFile(directory, ".gitignore"). */ fingerprint:
        async (directory, signal) => {
          const configuration = applicationStore.getSnapshot().workspace.configuration;
          let gitignore = "";
          if (configuration.parseGitignore) {
            try {
              gitignore = await readTextFile(directory, ".gitignore");
            } catch (reason) {
              if (!isMissingFile(reason)) throw reason;
            }
          }
          return fingerprintDirectoryStructure(directory, {
            signal,
            ignoreRules: buildWorkspaceIgnoreRules(configuration.scanExcludes, gitignore),
          });
        },
      /** Implements onStatus within runtime/workspace-runtime; produces this.publishSyncStatus(status). Inputs: status. Returns: void; effect only. */ onStatus:
        (status) => this.publishSyncStatus(status),
      /** Implements onChange within runtime/workspace-runtime; delegates to signal.throwIfAborted, applicationStore.getSnapshot, computeWorkspaceRescanDiff, mergePreservingMetadata, normalizeWorkspaceMetadata. Inputs: nextTree, signal. Returns: void; effect only. Guards: !state.tree.treeData. */ onChange:
        (nextTree, signal) => {
          signal.throwIfAborted();
          const state = applicationStore.getSnapshot();
          if (!state.tree.treeData) return;
          const diff = computeWorkspaceRescanDiff(state.tree.treeData, nextTree);
          mergePreservingMetadata(nextTree, state.tree.treeData, diff);
          const normalizedCount = normalizeWorkspaceMetadata(
            state.workspace.configuration,
            nextTree,
          );
          const selectedPath = findWorkspaceTreeNode(nextTree, state.tree.selectedPath)
            ? state.tree.selectedPath
            : nextTree.path;
          this.commitWorkspaceTree(nextTree, {
            selectedPath,
            expandedFolders: removeInvalidExpandedPaths(nextTree, state.tree.expandedFolders),
            focusRootPath: findWorkspaceTreeNode(nextTree, state.tree.focusRootPath)
              ? state.tree.focusRootPath
              : null,
            markUnsaved: true,
          });
          appendApplicationLog(
            normalizedCount > 0
              ? `Filesystem changes synchronized in-memory. Reassigned ${normalizedCount} node(s) whose layer tag was no longer available. Preserved documentation/tag metadata for ${diff.moved.length} moved/renamed node(s).`
              : `Filesystem changes synchronized in-memory. Preserved documentation/tag metadata for ${diff.moved.length} moved/renamed node(s).`,
          );
        },
      /** Implements onError within runtime/workspace-runtime; delegates to showApplicationNotice, String. Inputs: reason. Returns: void; effect only. Guards: !(reason instanceof DOMException && reason.name === "AbortError"); !this.syncErrorReported. Updates: this.syncErrorReported. */ onError:
        (reason) => {
          if (!(reason instanceof DOMException && reason.name === "AbortError")) {
            if (!this.syncErrorReported)
              showApplicationNotice({
                title: "Workspace synchronization failed",
                message: `${reason instanceof Error ? reason.message : String(reason)} The last complete worktree is retained. Automatic checks will retry; use Rescan & Sync after restoring disk access.`,
              });
            this.syncErrorReported = true;
          }
        },
    });
  };

  /** Stops the current watcher and publishes its idle state without changing workspace data.
   * @returns No return value; applies the described interaction or side effect.
   */
  private stopWorkspaceSync = (): void => {
    this.syncController.stop();
    this.publishSyncStatus("idle");
  };

  /** Maps watcher lifecycle into user-facing sync status without hiding errors behind unsaved-change status.
   * @param status Typed status input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on status === "watching". Assignments: this.syncErrorReported.
   */
  private publishSyncStatus(status: WorkspaceSyncStatus): void {
    if (status === "watching") this.syncErrorReported = false;
    updateWorkspace(
      /** Runs the updateWorkspace callback; produces syncStatus === workspace.syncStatus ? workspace : { ...workspace, syncStatus }. Inputs: workspace. Returns: the projected value described above. */ (
        workspace,
      ) => {
        const syncStatus =
          status === "error"
            ? "Sync Error"
            : workspace.hasUnsavedChanges
              ? "Changes Pending"
              : status === "syncing"
                ? "Syncing"
                : status === "watching"
                  ? "Watching"
                  : "Synced";
        return syncStatus === workspace.syncStatus ? workspace : { ...workspace, syncStatus };
      },
    );
  }
}

let runtime: WorkspaceRuntime | null = null;

/** Returns the singleton neutral workspace coordinator, creating its owned connection listener and controllers once.
 * @returns WorkspaceRuntime produced by the described calculation or render.
 * @remarks Branches on runtime. Assignments: runtime.
 */
export function getWorkspaceRuntime(): WorkspaceRuntime {
  if (runtime) return runtime;
  runtime = new WorkspaceRuntime();
  return runtime;
}
