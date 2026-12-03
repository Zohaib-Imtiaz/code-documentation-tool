import {
  createActivityLog,
  createVersionSnapshot,
  getNextVersionLabel,
  type VersionSnapshot,
} from "core/Versions/Versions";
import { assertWorkspaceReady } from "core/Workspace/Workspace";
import {
  normalizeWorkspaceMetadata,
  withCompleteWorkspaceRules,
} from "core/Workspace/Workspace.configuration";
import { EMPTY_WORKSPACE_FILTER } from "core/WorkspaceFilters/WorkspaceFilters";
import { getWorkspaceFolderPaths } from "core/WorkspaceTree/workspace-tree-index";
import { countWorkspaceTreeNodes } from "core/WorkspaceTree/WorkspaceTree";
import type {
  HeaderFeatureSnapshot,
  HeaderSnapshotSource,
  SaveVersionInput,
} from "features/Header/Header.d";
import {
  getConnectedRootDirectory,
  getConnectedVersionsDirectory,
  getConnectionRevision,
} from "filesystem/browser-filesystem";
import {
  loadLatestVersionFromDisk,
  loadVersionsFromDisk,
  writeVersionToDisk,
} from "filesystem/version-persistence";
import { appendApplicationLog, showApplicationNotice } from "runtime/feedback-controller";
import type { DirectoryNode } from "state/application-store";
import { applicationStore, setApplicationState } from "state/application-store";
let versionViewRevision = 0;

const folderOptions = new WeakMap<DirectoryNode, Array<{ value: string; label: string }>>();

/** Collects the workspace folder choices used by Add Node through the shared immutable-tree folder cache.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @returns Array<{ value: string; label: string }> produced by the described calculation or render.
 * @remarks Branches on !node; cached.
 */
function collectFolders(node: DirectoryNode | null): Array<{ value: string; label: string }> {
  if (!node) return [];
  const cached = folderOptions.get(node);
  if (cached) return cached;
  const result = getWorkspaceFolderPaths(node).map(
    /** Runs the getWorkspaceFolderPaths(node).map; produces ({ value: path, label: path }). Inputs: path. Returns: { value: string; label: string; }. */ (
      path,
    ) => ({ value: path, label: path }),
  );
  folderOptions.set(node, result);
  return result;
}

/** Publishes a restored snapshot, including its configuration and activity, and resets every active search/filter/focus expansion state.
 * @param version Typed version input.
 * @param index Typed index input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Assignments: versionViewRevision.
 */
function commitVersion(version: VersionSnapshot, index: number): void {
  versionViewRevision += 1;
  const tree = structuredClone(version.treeData);
  const current = applicationStore.getSnapshot();
  const configuration = withCompleteWorkspaceRules({
    ...current.workspace.configuration,
    ...structuredClone(version.filterConfig),
  });
  normalizeWorkspaceMetadata(configuration, tree);
  const nodeCount = countWorkspaceTreeNodes(tree);
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, nodeCount, visibleNodeCount: nodeCount, versionLabel: version.versionLabel, syncStatus: getConnectedRootDir…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      workspace: {
        ...previous.workspace,
        nodeCount,
        visibleNodeCount: nodeCount,
        versionLabel: version.versionLabel,
        syncStatus: getConnectedRootDirectory() ? "Watching" : "Synced",
        hasUnsavedChanges: version.draft === true,
        configuration,
        rootName: tree.name,
      },
      tree: {
        ...previous.tree,
        treeData: tree,
        selectedPath: tree.path,
        expandedFolders: { [tree.path]: true },
        focusRootPath: null,
        keyboardFocusPath: tree.path,
      },
      filters: {
        query: "",
        criteria: structuredClone(EMPTY_WORKSPACE_FILTER),
        previousExpandedFolders: null,
      },
      versions: { ...previous.versions, currentIndex: index },
      activity: { versionLabel: version.versionLabel, entries: structuredClone(version.logs) },
    }),
  );
}

/** Creates the initial in-memory draft snapshot and initializes workspace/activity version state without persisting it automatically.
 * @param tree Complete workspace root captured for this operation.
 * @param versionLabel Typed versionLabel input.
 * @param logText Typed logText input.
 * @returns No return value; applies the described interaction or side effect.
 */
export function initializeFirstVersion(
  tree: DirectoryNode,
  versionLabel: string,
  logText: string,
): void {
  const state = applicationStore.getSnapshot();
  const first = createVersionSnapshot({
    versionLabel,
    treeData: tree,
    configuration: state.workspace.configuration,
    intent: "Initial Setup",
    done: logText,
    draft: true,
    logs: [createActivityLog(state.user.userId, logText)],
  });
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, versions: { items: [first], currentIndex: 0 } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({ ...previous, versions: { items: [first], currentIndex: 0 } }),
  );
  commitVersion(first, 0);
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, syncStatus: "Changes Pending", hasUnsavedChanges: true } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      workspace: { ...previous.workspace, syncStatus: "Changes Pending", hasUnsavedChanges: true },
    }),
  );
}

/** Restores the active disk snapshot with connection guards and schedules complete history hydration after the tree is available.
 * @returns Promise of boolean; rejection follows the stated failure/guard contract.
 * @remarks Branches on !directory; revision !== getConnectionRevision(); !latest. Awaited work: loadLatestVersionFromDisk(directory).
 * @throws new DOMException("Workspace changed", "AbortError")
 */
export async function restoreLatestVersion(): Promise<boolean> {
  const directory = getConnectedVersionsDirectory();
  const revision = getConnectionRevision();
  if (!directory) return false;
  const latest = await loadLatestVersionFromDisk(directory);
  if (revision !== getConnectionRevision())
    throw new DOMException("Workspace changed", "AbortError");
  if (!latest) return false;
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, versions: { items: [latest], currentIndex: 0 } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({ ...previous, versions: { items: [latest], currentIndex: 0 } }),
  );
  commitVersion(latest, 0);
  appendApplicationLog(`Restored active snapshot (${latest.versionLabel}) from disk.`);
  scheduleVersionHistoryHydration(directory, revision);
  return true;
}

let historyLoad: {
  directory: FileSystemDirectoryHandle;
  revision: number;
  promise: Promise<VersionSnapshot[]>;
} | null = null;
let saveTail: Promise<unknown> = Promise.resolve();

/** Shares complete history loading for one directory/revision and evicts rejected loads so later saves can retry safely.
 * @param directory Typed directory input.
 * @param revision Captured workspace generation; mismatched generations must not publish results.
 * @returns Promise of VersionSnapshot[]; rejection follows the stated failure/guard contract.
 * @remarks Branches on historyLoad?.directory === directory && historyLoad.revision === revision. Assignments: historyLoad.
 */
function completeVersionHistory(
  directory: FileSystemDirectoryHandle,
  revision: number,
): Promise<VersionSnapshot[]> {
  if (historyLoad?.directory === directory && historyLoad.revision === revision)
    return historyLoad.promise;
  const promise = loadVersionsFromDisk(directory);
  historyLoad = { directory, revision, promise };
  void promise.catch(
    /** Runs the promise catch continuation; updates historyLoad. No arguments. Returns: void; effect only. Guards: historyLoad?.promise === promise. Updates: historyLoad. */ () => {
      if (historyLoad?.promise === promise) historyLoad = null;
    },
  );
  return promise;
}

/** Schedules history loading during idle time, or the next task when idle callbacks are unavailable, and reports current failures visibly.
 * @param directory Typed directory input.
 * @param revision Captured workspace generation; mismatched generations must not publish results.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on typeof window !== "undefined" && "requestIdleCallback" in window.
 */
function scheduleVersionHistoryHydration(
  directory: FileSystemDirectoryHandle,
  revision: number,
): void {
  /** Implements hydrate within runtime/version-runtime; delegates to hydrateVersionHistory(directory, revision).catch, hydrateVersionHistory.
   * @returns No return value; applies the described interaction or side effect.
   */
  const hydrate = (): void => {
    void hydrateVersionHistory(directory, revision).catch(
      /** Runs the promise catch continuation; delegates to getConnectionRevision, showApplicationNotice, String. Inputs: reason. Returns: void; effect only. Guards: revision === getConnectionRevision(). */ (
        reason: unknown,
      ) => {
        if (revision === getConnectionRevision())
          showApplicationNotice({
            title: "Version history could not be loaded",
            message: reason instanceof Error ? reason.message : String(reason),
          });
      },
    );
  };
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    window.requestIdleCallback(hydrate, { timeout: 1200 });
  } else {
    setTimeout(hydrate, 0);
  }
}

/** Merges full disk history with session snapshots while preserving the currently selected version and rejecting stale bindings.
 * @param directory Typed directory input.
 * @param revision Captured workspace generation; mismatched generations must not publish results.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on revision !== getConnectionRevision(); !versions.length || revision !== getConnectionRevision(). Awaited work: completeVersionHistory(directory, revision).
 */
async function hydrateVersionHistory(
  directory: FileSystemDirectoryHandle,
  revision: number,
): Promise<void> {
  if (revision !== getConnectionRevision()) return;
  const versions = await completeVersionHistory(directory, revision);
  if (!versions.length || revision !== getConnectionRevision()) return;
  setApplicationState(
    /** Computes the next ApplicationState state from { ...previous, versions: { items, currentIndex: Math.max(0, items.findIndex((version) => version.versionLabel === activeLabel)) } }; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => {
      const activeLabel = previous.versions.items[previous.versions.currentIndex]?.versionLabel;
      const merged = new Map(
        versions.map(
          /** Runs the versions.map; produces [version.versionLabel, version]. Inputs: version. Returns: [string, VersionSnapshot]. */ (
            version,
          ) => [version.versionLabel, version],
        ),
      );
      previous.versions.items.forEach(
        /** Runs the previous.versions.items.forEach; produces merged.set(version.versionLabel, version). Inputs: version. Returns: Map<string, VersionSnapshot>. */ (
          version,
        ) => merged.set(version.versionLabel, version),
      );
      const items = [...merged.values()];
      return {
        ...previous,
        versions: {
          items,
          currentIndex: Math.max(
            0,
            items.findIndex(
              /** Runs the items.findIndex callback; produces version.versionLabel === activeLabel. Inputs: version. Returns: boolean. */ (
                version,
              ) => version.versionLabel === activeLabel,
            ),
          ),
        },
      };
    },
  );
}

/** Queues explicit version saves in order; rejection settles the queue so a later corrected save can proceed.
 * @param input Validated command input or unknown external data to validate before use.
 * @returns Promise of VersionSnapshot; rejection follows the stated failure/guard contract.
 * @remarks Assignments: saveTail.
 */
export function saveVersion(input: SaveVersionInput): Promise<VersionSnapshot> {
  const revision = getConnectionRevision();
  const save = saveTail.then(
    /** Runs the promise then continuation; produces saveCurrentVersion(input, revision). No arguments. Returns: Promise<VersionSnapshot>. */ () =>
      saveCurrentVersion(input, revision),
  );
  saveTail = save.catch(
    /** Runs the promise catch continuation; produces undefined. No arguments. Returns: undefined. */ () =>
      undefined,
  );
  return save;
}

/** Captures a valid tree/configuration/activity snapshot, completes lazy history and persists through recoverable ordered writes. Newer live edits or version switches remain intact and pending.
 * @param input Validated command input or unknown external data to validate before use.
 * @param revision Captured workspace generation; mismatched generations must not publish results.
 * @returns Promise of VersionSnapshot; rejection follows the stated failure/guard contract.
 * @remarks Branches on !state.tree.treeData; directory. Awaited work: completeVersionHistory(directory, revision); writeVersionToDisk(directory, version, versions, state.workspace.configuration). Assignments: version, versions, historyLoad.
 * @throws new Error("Load a workspace before creating a version.")
 */
async function saveCurrentVersion(
  input: SaveVersionInput,
  revision: number,
): Promise<VersionSnapshot> {
  /** Implements assertCurrent within runtime/version-runtime; delegates to getConnectionRevision.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on revision !== getConnectionRevision().
   * @throws new Error("Workspace changed during save. The new workspace was not modified.")
   */
  const assertCurrent = (): void => {
    if (revision !== getConnectionRevision())
      throw new Error("Workspace changed during save. The new workspace was not modified.");
  };
  assertCurrent();
  assertWorkspaceReady(applicationStore.getSnapshot().workspace.connectionStatus);
  const directory = getConnectedVersionsDirectory();
  const diskHistory = directory ? await completeVersionHistory(directory, revision) : [];
  assertCurrent();
  const state = applicationStore.getSnapshot();
  if (!state.tree.treeData) throw new Error("Load a workspace before creating a version.");
  const viewRevision = versionViewRevision;
  const merged = new Map(
    diskHistory.map(
      /** Runs the diskHistory.map; produces [version.versionLabel, version]. Inputs: version. Returns: [string, VersionSnapshot]. */ (
        version,
      ) => [version.versionLabel, version],
    ),
  );
  state.versions.items.forEach(
    /** Runs the state.versions.items.forEach; produces merged.set(version.versionLabel, version). Inputs: version. Returns: Map<string, VersionSnapshot>. */ (
      version,
    ) => merged.set(version.versionLabel, version),
  );
  const existing = [...merged.values()];
  const active = state.versions.items[state.versions.currentIndex];
  const completesInitial =
    existing.length === 1 && active?.versionLabel === "v1.0" && active.draft === true;
  const versionLabel = completesInitial ? active.versionLabel : getNextVersionLabel(existing);
  const message = completesInitial
    ? "Version v1.0 snapshot explicitly saved and persisted."
    : `Version ${versionLabel} snapshot saved.`;
  let version = createVersionSnapshot({
    versionLabel,
    treeData: state.tree.treeData,
    configuration: state.workspace.configuration,
    intent: input.intent || (completesInitial ? active.intent : "Manual Workspace Save"),
    done: input.done || "Applied active in-memory modifications",
    draft: false,
    logs: [createActivityLog(state.user.userId, message), ...state.activity.entries],
  });
  let versions = completesInitial ? [version] : [...existing, version];
  if (directory) {
    version = await writeVersionToDisk(directory, version, versions, state.workspace.configuration);
    assertCurrent();
    versions = versions.map(
      /** Runs the versions.map; produces item.versionLabel === version.versionLabel ? version : item. Inputs: item. Returns: VersionSnapshot. */ (
        item,
      ) => (item.versionLabel === version.versionLabel ? version : item),
    );
    historyLoad = { directory, revision, promise: Promise.resolve(versions) };
  }
  const index = versions.findIndex(
    /** Runs the versions.findIndex callback; produces item.versionLabel === version.versionLabel. Inputs: item. Returns: boolean. */ (
      item,
    ) => item.versionLabel === version.versionLabel,
  );
  const unchanged =
    applicationStore.getSnapshot().tree.treeData === state.tree.treeData &&
    applicationStore.getSnapshot().workspace.configuration === state.workspace.configuration;
  setApplicationState(
    /** Computes the next ApplicationState state from { ...previous, versions: { items: versions, currentIndex: sameView ? index : Math.max(0, versions.findIndex((item) => item.versionLabel === currentLabel)) }, a…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => {
      const currentLabel = previous.versions.items[previous.versions.currentIndex]?.versionLabel;
      const sameView =
        viewRevision === versionViewRevision && currentLabel === active?.versionLabel;
      return {
        ...previous,
        versions: {
          items: versions,
          currentIndex: sameView
            ? index
            : Math.max(
                0,
                versions.findIndex(
                  /** Runs the versions.findIndex callback; produces item.versionLabel === currentLabel. Inputs: item. Returns: boolean. */ (
                    item,
                  ) => item.versionLabel === currentLabel,
                ),
              ),
        },
        activity: sameView
          ? { ...previous.activity, versionLabel: version.versionLabel }
          : previous.activity,
        workspace: {
          ...previous.workspace,
          versionLabel: sameView ? version.versionLabel : previous.workspace.versionLabel,
          hasUnsavedChanges: sameView ? !unchanged : previous.workspace.hasUnsavedChanges,
          syncStatus: !sameView
            ? previous.workspace.syncStatus
            : unchanged
              ? directory
                ? "Watching"
                : "Synced"
              : "Changes Pending",
        },
      };
    },
  );
  appendApplicationLog(unchanged ? message : `${message} Newer in-memory changes remain pending.`);
  showApplicationNotice({
    title: directory ? "Version saved" : "Snapshot saved",
    message: directory
      ? `Saved version '${version.versionLabel}' directly to ./project_versions/ on disk.${unchanged ? "" : " Newer in-memory changes remain pending."}`
      : `Saved snapshot '${version.versionLabel}' in this browser session. Connect a workspace disk to persist it to local files.${unchanged ? "" : " Newer in-memory changes remain pending."}`,
  });
  return version;
}

/** Restores the currently available selected snapshot after checking workspace readiness; missing versions reject for inline feedback.
 * @param index Typed index input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on !version.
 * @throws new Error("The selected version is no longer available.")
 */
export function loadVersion(index: number): void {
  assertWorkspaceReady(applicationStore.getSnapshot().workspace.connectionStatus);
  const version = applicationStore.getSnapshot().versions.items[index];
  if (!version) throw new Error("The selected version is no longer available.");
  commitVersion(version, index);
  appendApplicationLog(`Switched workspace view to version '${version.versionLabel}'.`);
}

/** Builds the header’s workspace, folder, tag and version view from a supplied snapshot without mutating application state.
 * @param state Typed state input; defaults to applicationStore.getSnapshot().
 * @returns HeaderFeatureSnapshot produced by the described calculation or render.
 */
export function getHeaderSnapshot(
  state: HeaderSnapshotSource = applicationStore.getSnapshot(),
): HeaderFeatureSnapshot {
  return {
    hasWorkspace: Boolean(state.tree.treeData),
    selectedPath: state.tree.selectedPath,
    folders: collectFolders(state.tree.treeData),
    layers: Object.entries(state.workspace.configuration.layers).map(
      /** Runs the Object.entries(state.workspace.configuration.layers).map; produces ({ value, label: value, color }). Inputs: argument1. Returns: { value: string; label: string; color: string; }. */ ([
        value,
        color,
      ]) => ({ value, label: value, color }),
    ),
    contentTags: Object.entries(state.workspace.configuration.contentTags).map(
      /** Runs the Object.entries(state.workspace.configuration.contentTags).map; produces ({ value, label: value, color }). Inputs: argument1. Returns: { value: string; label: string; color: string; }. */ ([
        value,
        color,
      ]) => ({ value, label: value, color }),
    ),
    versions: state.versions.items,
    currentVersionIndex: state.versions.currentIndex,
  };
}
