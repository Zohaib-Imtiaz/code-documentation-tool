import type { WorkspaceScanSettings } from "core/Workspace/Workspace";
import { normalizeWorkspaceMetadata } from "core/Workspace/Workspace.configuration";
import { createSampleProjectTree } from "defaults/sample-project";
import {
  clearConnectedDirectories,
  ensurePermission,
  getConnectedRootDirectory,
  getConnectedVersionsDirectory,
  getConnectionRevision,
  pickDirectory,
  setConnectedRootDirectory,
  setConnectedVersionsDirectory,
} from "filesystem/browser-filesystem";
import { ensureActiveCustomIconPack } from "runtime/custom-icon-runtime";
import {
  appendApplicationLog,
  runApplicationAction,
  showApplicationConfirm,
  showApplicationNotice,
} from "runtime/feedback-controller";
import { loadConnectedSettings, saveWorkspaceConfiguration } from "runtime/settings-runtime";
import { initializeFirstVersion, restoreLatestVersion } from "runtime/version-runtime";
import type { ConnectionBackup } from "runtime/workspace-connection-runtime.d";
import type { CommitWorkspaceTree } from "runtime/workspace-tree-runtime";
import { applyDocumentTheme } from "shared/theme/applyTheme";
import type { DirectoryNode } from "state/application-store";
import { applicationStore, setApplicationState } from "state/application-store";

export class WorkspaceConnectionRuntime {
  private busy = false;
  private backup: ConnectionBackup | null = null;
  private bindingRevision: number | null = null;

  /** Constructs WorkspaceConnectionRuntime and initializes its owned resources and collaborators; construction does not imply automatic persistence.
   * @param actions Typed actions input.
   * @returns WorkspaceConnectionRuntime produced by the described calculation or render.
   */
  public constructor(
    private readonly actions: {
      commitTree: CommitWorkspaceTree;
      scan: (signal?: AbortSignal) => Promise<DirectoryNode>;
      startSync: () => Promise<void>;
      stopSync: () => void;
      isWatching: () => boolean;
    },
  ) {}

  /** Restores the captured workspace only while this connection attempt still owns the binding, restarts prior resources and never overwrites a replacement connection.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !owned; !backup; backup.state.ui.iconHydration.status === "loading". Assignments: this.backup, this.bindingRevision.
   */
  private rollback(): void {
    const backup = this.backup;
    this.backup = null;
    const owned = this.bindingRevision === getConnectionRevision();
    this.bindingRevision = null;
    if (!owned) return;
    this.actions.stopSync();
    if (!backup) return;
    setConnectedRootDirectory(backup.root);
    setConnectedVersionsDirectory(backup.versions);
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, workspace: backup.state.workspace, tree: backup.state.tree, versions: backup.state.versions, user: backup.state.user, activity: backup.state.ac…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        workspace: backup.state.workspace,
        tree: backup.state.tree,
        versions: backup.state.versions,
        user: backup.state.user,
        activity: backup.state.activity,
        filters: backup.state.filters,
        ui: {
          ...previous.ui,
          theme: backup.state.ui.theme,
          iconHydration: backup.state.ui.iconHydration,
        },
      }),
    );
    applyDocumentTheme(backup.state.ui.theme);
    if (backup.state.ui.iconHydration.status === "loading") {
      // The old read belongs to an invalidated binding. Restart it for the
      // restored directory so rollback cannot leave a permanent loading state.
      void runApplicationAction("Custom icons could not be restored", ensureActiveCustomIconPack);
    }
    if (backup.watching)
      void runApplicationAction(
        "Workspace watcher could not be started",
        /** Runs the runApplicationAction callback; produces this.actions.startSync(). No arguments. Returns: Promise<void>. */ () =>
          this.actions.startSync(),
      );
  }

  /** Keeps the old watcher alive during native picking, then transactionally binds and restores the new workspace or opens onboarding. Permission, validation and setup failures remain visible and recoverable.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on this.backup && this.bindingRevision !== getConnectionRevision(); this.busy || this.backup; !await ensurePermission(root, "readwrite"). Awaited work: pickDirectory("readwrite"); ensurePermission(root, "readwrite"); root.getDirectoryHandle("project_versions", { create: true }); loadConnectedSettings(). Assignments: this.backup, this.bindingRevision, this.busy.
   */
  public connectWorkspace = async (): Promise<void> => {
    if (this.backup && this.bindingRevision !== getConnectionRevision()) {
      this.backup = null;
      this.bindingRevision = null;
    }
    if (this.busy || this.backup) return;
    this.busy = true;
    try {
      // Open synchronously from the user gesture; the current watcher stays alive during the picker.
      const root = await pickDirectory("readwrite");
      if (!(await ensurePermission(root, "readwrite")))
        throw new Error("Workspace disk permission was denied.");
      const versions = await root.getDirectoryHandle("project_versions", { create: true });
      this.backup = {
        state: applicationStore.getSnapshot(),
        root: getConnectedRootDirectory(),
        versions: getConnectedVersionsDirectory(),
        watching: this.actions.isWatching(),
      };
      this.actions.stopSync();
      setConnectedRootDirectory(root);
      setConnectedVersionsDirectory(versions);
      this.bindingRevision = getConnectionRevision();
      setApplicationState(
        /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, connectionStatus: "connecting", syncStatus: "Connecting", onboarding: null, rescan: null }, ui: { ...previo…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
          previous,
        ) => ({
          ...previous,
          workspace: {
            ...previous.workspace,
            connectionStatus: "connecting",
            syncStatus: "Connecting",
            onboarding: null,
            rescan: null,
          },
          ui: {
            ...previous.ui,
            iconHydration: { status: "idle", packId: "", message: "", missingAssets: 0 },
          },
        }),
      );
      await loadConnectedSettings();
      const restored = await restoreLatestVersion();
      if (restored) {
        this.backup = null;
        this.bindingRevision = null;
        setApplicationState(
          /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, connectionStatus: "connected", rootName: root.name, diskStatus: "Disk: Bound", syncStatus: "Watching" } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
            previous,
          ) => ({
            ...previous,
            workspace: {
              ...previous.workspace,
              connectionStatus: "connected",
              rootName: root.name,
              diskStatus: "Disk: Bound",
              syncStatus: "Watching",
            },
          }),
        );
        appendApplicationLog("Connected workspace directory disk successfully.");
        void runApplicationAction(
          "Workspace watcher could not be started",
          /** Runs the runApplicationAction callback; produces this.actions.startSync(). No arguments. Returns: Promise<void>. */ () =>
            this.actions.startSync(),
        );
        void ensureActiveCustomIconPack().catch(
          /** Runs the promise catch continuation; delegates to getConnectedRootDirectory, showApplicationNotice, errorMessage. Inputs: reason. Returns: void; effect only. Guards: !(reason instanceof DOMException && reason.name === "AbortError") && root === getConnecte…. */ (
            reason: unknown,
          ) => {
            if (
              !(reason instanceof DOMException && reason.name === "AbortError") &&
              root === getConnectedRootDirectory()
            )
              showApplicationNotice({
                title: "Custom icons could not be loaded",
                message: errorMessage(reason),
              });
          },
        );
      } else {
        const configuration = applicationStore.getSnapshot().workspace.configuration;
        setApplicationState(
          /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, connectionStatus: "onboarding", rootName: root.name, diskStatus: "Disk: Bound", syncStatus: "Setup Required…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
            previous,
          ) => ({
            ...previous,
            workspace: {
              ...previous.workspace,
              connectionStatus: "onboarding",
              rootName: root.name,
              diskStatus: "Disk: Bound",
              syncStatus: "Setup Required",
              onboarding: {
                directoryName: root.name,
                scanExcludes: configuration.scanExcludes,
                parseGitignore: configuration.parseGitignore,
              },
            },
          }),
        );
      }
    } catch (reason) {
      if (this.backup) this.rollback();
      if (!(reason instanceof DOMException && reason.name === "AbortError"))
        showApplicationNotice({
          title: "Workspace connection failed",
          message: errorMessage(reason),
        });
    } finally {
      this.busy = false;
    }
  };

  /** Cancels idle onboarding by restoring its captured workspace; an in-flight initialization cannot be dismissed into a partial state.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !this.busy.
   */
  public closeOnboarding = (): void => {
    if (!this.busy) this.rollback();
  };

  /** Updates the editable scan exclusions and gitignore policy in both onboarding and workspace configuration.
   * @param settings Exclusion patterns and gitignore policy edited during workspace onboarding.
   * @returns No return value; applies the described interaction or side effect.
   */
  public syncOnboardingScanSettings = (settings: WorkspaceScanSettings): void => {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, configuration: { ...previous.workspace.configuration, ...settings }, onboarding: previous.workspace.onboard…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        workspace: {
          ...previous.workspace,
          configuration: { ...previous.workspace.configuration, ...settings },
          onboarding: previous.workspace.onboarding
            ? { ...previous.workspace.onboarding, ...settings }
            : null,
        },
      }),
    );
  };

  /** Builds the selected scanned, blank or sample workspace, persists setup before publication and guards binding ownership. Scan failures leave onboarding available for retry.
   * @param option Typed option input.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on this.busy || !this.backup; revision !== getConnectionRevision(); root && option === "scan". Awaited work: this.actions.scan(); saveWorkspaceConfiguration(). Assignments: this.busy, this.backup, this.bindingRevision.
   */
  public chooseOnboardingOption = async (option: "scan" | "blank" | "sample"): Promise<void> => {
    if (this.busy || !this.backup) return;
    this.busy = true;
    const revision = getConnectionRevision();
    const root = getConnectedRootDirectory();
    try {
      const rootName = root?.name ?? "workspace";
      const configuration = structuredClone(applicationStore.getSnapshot().workspace.configuration);
      const tree: DirectoryNode =
        option === "scan"
          ? await this.actions.scan()
          : option === "sample"
            ? createSampleProjectTree()
            : {
                name: rootName,
                type: "folder",
                path: rootName,
                description: `Root folder directory for ${rootName}.`,
                purpose: "Primary workspace container.",
                layer: "",
                contentTags: [],
                children: [],
              };
      if (revision !== getConnectionRevision()) throw new Error("Workspace changed during setup.");
      normalizeWorkspaceMetadata(configuration, tree);
      await saveWorkspaceConfiguration();
      if (revision !== getConnectionRevision()) throw new Error("Workspace changed during setup.");
      this.actions.commitTree(tree, {
        selectedPath: tree.path,
        expandedFolders: { [tree.path]: true },
        focusRootPath: null,
        versionLabel: "v1.0",
        configuration,
      });
      initializeFirstVersion(
        tree,
        "v1.0",
        option === "scan"
          ? `Scanned and built tree for '${rootName}'.`
          : option === "sample"
            ? "Loaded default sample project template."
            : `Initialized blank workspace '${rootName}'.`,
      );
      this.backup = null;
      this.bindingRevision = null;
      setApplicationState(
        /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, onboarding: null, connectionStatus: root ? "connected" : "unbound", syncStatus: "Changes Pending" } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
          previous,
        ) => ({
          ...previous,
          workspace: {
            ...previous.workspace,
            onboarding: null,
            connectionStatus: root ? "connected" : "unbound",
            syncStatus: "Changes Pending",
          },
        }),
      );
      // Manual/sample modeling remains disk-bound for saving, but requires explicit rescan to adopt disk structure.
      if (root && option === "scan")
        void runApplicationAction(
          "Workspace watcher could not be started",
          /** Runs the runApplicationAction callback; produces this.actions.startSync(). No arguments. Returns: Promise<void>. */ () =>
            this.actions.startSync(),
        );
    } catch (reason) {
      if (revision !== getConnectionRevision()) {
        this.backup = null;
        this.bindingRevision = null;
        return;
      }
      showApplicationNotice({ title: "Workspace setup failed", message: errorMessage(reason) });
    } finally {
      this.busy = false;
    }
  };

  /** Confirms replacing loaded data, guards stale confirmation and detaches disk watching before publishing the sample workspace.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on this.busy || this.backup; before && !await showApplicationConfirm({ title: "Replace current workspace?", confirmLab…; revision !== getConnectionRevision() || before !== applicationStore.getSnapshot().tree.tr…. Awaited work: showApplicationConfirm({ title: "Replace current workspace?", confirmLabel: "Replace work…. Assignments: this.busy.
   */
  public loadSampleProject = async (): Promise<void> => {
    if (this.busy || this.backup) return;
    this.busy = true;
    const revision = getConnectionRevision();
    const before = applicationStore.getSnapshot().tree.treeData;
    try {
      if (
        before &&
        !(await showApplicationConfirm({
          title: "Replace current workspace?",
          confirmLabel: "Replace workspace",
          message:
            "Loading sample data will replace your current workspace structure. Any unsaved in-memory changes will be discarded.",
        }))
      )
        return;
      if (
        revision !== getConnectionRevision() ||
        before !== applicationStore.getSnapshot().tree.treeData
      )
        throw new Error("Workspace changed during confirmation. Review it and try again.");
      this.actions.stopSync();
      clearConnectedDirectories();
      const tree = createSampleProjectTree();
      const configuration = structuredClone(applicationStore.getSnapshot().workspace.configuration);
      normalizeWorkspaceMetadata(configuration, tree);
      this.actions.commitTree(tree, {
        selectedPath: tree.path,
        expandedFolders: { [tree.path]: true },
        focusRootPath: null,
        versionLabel: "v1.0",
        configuration,
      });
      initializeFirstVersion(tree, "v1.0", "Loaded default sample project template.");
      setApplicationState(
        /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, onboarding: null, rescan: null }, ui: { ...previous.ui, iconHydration: { status: "idle", packId: "", messag…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
          previous,
        ) => ({
          ...previous,
          workspace: { ...previous.workspace, onboarding: null, rescan: null },
          ui: {
            ...previous.ui,
            iconHydration: { status: "idle", packId: "", message: "", missingAssets: 0 },
          },
        }),
      );
    } catch (reason) {
      showApplicationNotice({
        title: "Sample project could not be loaded",
        message: errorMessage(reason),
      });
    } finally {
      this.busy = false;
    }
  };
}

/** Implements errorMessage within runtime/workspace-connection-runtime; produces reason instanceof Error ? reason.message : String(reason).
 * @param reason Typed reason input.
 * @returns string produced by the described calculation or render.
 */
function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason);
}
