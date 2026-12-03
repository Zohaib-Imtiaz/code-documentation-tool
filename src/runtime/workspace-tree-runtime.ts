import { getWorkspaceFallbackLayer } from "core/Workspace/Workspace.configuration";
import {
  getWorkspaceFilterEvaluation,
  prepareWorkspaceFilterEvaluation,
} from "core/WorkspaceFilters/filter-evaluation-cache";
import {
  getMatchingFolderExpansion,
  parseWorkspaceSearchQuery,
} from "core/WorkspaceFilters/WorkspaceFilters";
import {
  addWorkspaceTreeNode,
  countWorkspaceTreeNodes,
  findWorkspaceTreeNode,
  setWorkspaceFoldersExpanded,
} from "core/WorkspaceTree/WorkspaceTree";
import type { AddNodeInput } from "features/Header/Header.d";
import { getConnectionRevision } from "filesystem/browser-filesystem";
import { workspaceWorkerPool } from "runtime/background-task-runtime";
import { appendApplicationLog, showApplicationNotice } from "runtime/feedback-controller";
import type { CommitWorkspaceTree } from "runtime/workspace-tree-runtime.d";
import { applicationStore, setApplicationState } from "state/application-store";

export class WorkspaceTreeRuntime {
  private searchController: AbortController | null = null;
  private searchRevision = 0;

  /** Constructs WorkspaceTreeRuntime and initializes its owned resources and collaborators; construction does not imply automatic persistence.
   * @param commitTree Typed commitTree input.
   * @returns WorkspaceTreeRuntime produced by the described calculation or render.
   */
  public constructor(private readonly commitTree: CommitWorkspaceTree) {}

  /** Selects an existing worktree path while preserving expansion and focus-root state.
   * @param path Root-relative node or asset path used by this operation.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on state.tree.selectedPath === path && state.tree.keyboardFocusPath === path; !findWorkspaceTreeNode(state.tree.treeData, path).
   */
  public selectNode = (path: string): void => {
    const state = applicationStore.getSnapshot();
    if (state.tree.selectedPath === path && state.tree.keyboardFocusPath === path) return;
    if (!findWorkspaceTreeNode(state.tree.treeData, path)) return;
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, tree: { ...previous.tree, selectedPath: path, keyboardFocusPath: path }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        tree: { ...previous.tree, selectedPath: path, keyboardFocusPath: path },
      }),
    );
  };

  /** Publishes the current tree keyboard focus independently of node selection.
   * @param path Root-relative node or asset path used by this operation.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on state.tree.keyboardFocusPath === path || !findWorkspaceTreeNode(state.tree.treeData, path).
   */
  public setKeyboardFocus = (path: string): void => {
    const state = applicationStore.getSnapshot();
    if (state.tree.keyboardFocusPath === path || !findWorkspaceTreeNode(state.tree.treeData, path))
      return;
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, tree: { ...previous.tree, keyboardFocusPath: path } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({ ...previous, tree: { ...previous.tree, keyboardFocusPath: path } }),
    );
  };

  /** Toggles one folder’s expansion using an immutable expansion map.
   * @param path Root-relative node or asset path used by this operation.
   * @param expanded Typed expanded input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !node || node.type !== "folder"; state.tree.expandedFolders[path] === nextExpanded.
   */
  public toggleFolder = (path: string, expanded?: boolean): void => {
    const state = applicationStore.getSnapshot();
    const node = findWorkspaceTreeNode(state.tree.treeData, path);
    if (!node || node.type !== "folder") return;
    const nextExpanded = expanded ?? !state.tree.expandedFolders[path];
    if (state.tree.expandedFolders[path] === nextExpanded) return;
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, tree: { ...previous.tree, expandedFolders: { ...previous.tree.expandedFolders, [path]: nextExpanded, }, }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        tree: {
          ...previous.tree,
          expandedFolders: {
            ...previous.tree.expandedFolders,
            [path]: nextExpanded,
          },
        },
      }),
    );
  };

  /** Batch-expands or collapses folders using the cached folder-path index.
   * @param expanded Typed expanded input.
   * @returns No return value; applies the described interaction or side effect.
   */
  public setAllFoldersExpanded = (expanded: boolean): void => {
    const tree = applicationStore.getSnapshot().tree.treeData;
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, tree: { ...previous.tree, expandedFolders: setWorkspaceFoldersExpanded(tree, expanded) }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        tree: { ...previous.tree, expandedFolders: setWorkspaceFoldersExpanded(tree, expanded) },
      }),
    );
    appendApplicationLog(expanded ? "Expanded tree hierarchy." : "Collapsed tree hierarchy.");
  };

  /** Parses a new query, cancels older filter work and uses workers for large trees; applies only fresh results and restores prior criteria on failure/cancellation.
   * @param query Typed query input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !normalizedQuery; state.tree.treeData && countWorkspaceTreeNodes(state.tree.treeData) >= 10_000. Assignments: this.searchController, this.searchRevision.
   */
  public applySearch = (query: string): void => {
    this.searchController?.abort();
    this.searchController = null;
    this.searchRevision += 1;
    const rawQuery = String(query ?? "");
    const normalizedQuery = rawQuery.trim();
    const state = applicationStore.getSnapshot();
    const criteria = parseWorkspaceSearchQuery(normalizedQuery);
    if (!normalizedQuery) {
      const restoredExpansion = state.filters.previousExpandedFolders ?? state.tree.expandedFolders;
      setApplicationState(
        /** Computes the next ApplicationState state from ({ ...previous, filters: { query: rawQuery, criteria, previousExpandedFolders: null }, tree: { ...previous.tree, expandedFolders: restoredExpansion }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
          previous,
        ) => ({
          ...previous,
          filters: { query: rawQuery, criteria, previousExpandedFolders: null },
          tree: { ...previous.tree, expandedFolders: restoredExpansion },
        }),
      );
      return;
    }

    if (state.tree.treeData && countWorkspaceTreeNodes(state.tree.treeData) >= 10_000) {
      const root = state.tree.treeData,
        layers = state.workspace.configuration.layers;
      const revision = this.searchRevision,
        connection = getConnectionRevision(),
        controller = new AbortController();
      this.searchController = controller;
      // Keep the previous valid result while the input reflects the user's newest request.
      setApplicationState(
        /** Computes the next ApplicationState state from ({ ...previous, filters: { ...previous.filters, query: rawQuery } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
          previous,
        ) => ({ ...previous, filters: { ...previous.filters, query: rawQuery } }),
      );

      /** Implements isCurrent within runtime/workspace-tree-runtime; produces !controller.signal.aborted && revision === this.searchRevision && connection === getConnectionRevision() && current.tree.treeData === root && current.workspace….
       * @returns boolean produced by the described calculation or render.
       */
      const isCurrent = (): boolean => {
        const current = applicationStore.getSnapshot();
        return (
          !controller.signal.aborted &&
          revision === this.searchRevision &&
          connection === getConnectionRevision() &&
          current.tree.treeData === root &&
          current.workspace.configuration.layers === layers
        );
      };
      const stop = applicationStore.subscribe(
        /** Runs the applicationStore.subscribe callback; delegates to isCurrent, controller.abort. No arguments. Returns: void; effect only. Guards: !isCurrent(). */ () => {
          if (!isCurrent()) controller.abort();
        },
      );
      void workspaceWorkerPool
        .run(
          "filter",
          { root, criteria, layers },
          {
            title: "Search workspace",
            revision: `${connection}:${revision}`,
            isCurrent,
            signal: controller.signal,
          },
        )
        .then(
          /** Runs the promise then continuation; delegates to isCurrent, prepareWorkspaceFilterEvaluation. Inputs: result. Returns: void; effect only. Guards: !isCurrent(). */ (
            result,
          ) => {
            if (!isCurrent()) return;
            prepareWorkspaceFilterEvaluation(criteria, layers, root, result);
            setApplicationState(
              /** Computes the next ApplicationState state from ({ ...previous, filters: { query: rawQuery, criteria, previousExpandedFolders: previous.filters.previousExpandedFolders ?? previous.tree.expandedFolders }, tre…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
                previous,
              ) => ({
                ...previous,
                filters: {
                  query: rawQuery,
                  criteria,
                  previousExpandedFolders:
                    previous.filters.previousExpandedFolders ?? previous.tree.expandedFolders,
                },
                tree: {
                  ...previous.tree,
                  expandedFolders: { ...previous.tree.expandedFolders, ...result.expansion },
                },
              }),
            );
          },
        )
        .catch(
          /** Runs the promise catch continuation; delegates to isCurrent, showApplicationNotice, String. Inputs: reason. Returns: void; effect only. Guards: isCurrent(); reason instanceof Error && reason.name === "AbortError". */ (
            reason: unknown,
          ) => {
            if (isCurrent())
              setApplicationState(
                /** Computes the next ApplicationState state from ({ ...previous, filters: { ...previous.filters, query: state.filters.query } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
                  previous,
                ) => ({
                  ...previous,
                  filters: { ...previous.filters, query: state.filters.query },
                }),
              );
            if (reason instanceof Error && reason.name === "AbortError") return;
            showApplicationNotice({
              title: "Search failed",
              message: reason instanceof Error ? reason.message : String(reason),
            });
          },
        )
        .finally(stop);
      return;
    }

    const evaluation = getWorkspaceFilterEvaluation(criteria, state.workspace.configuration.layers);
    const matchingExpansion = getMatchingFolderExpansion(state.tree.treeData, evaluation);
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, filters: { query: rawQuery, criteria, previousExpandedFolders: previous.filters.previousExpandedFolders ?? previous.tree.expandedFolders, }, tr…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        filters: {
          query: rawQuery,
          criteria,
          previousExpandedFolders:
            previous.filters.previousExpandedFolders ?? previous.tree.expandedFolders,
        },
        tree: {
          ...previous.tree,
          expandedFolders: { ...previous.tree.expandedFolders, ...matchingExpansion },
        },
      }),
    );
  };

  /** Limits the visible workspace to the selected folder without changing the underlying tree.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !node || node.type !== "folder".
   */
  public focusSelectedFolder = (): void => {
    const state = applicationStore.getSnapshot();
    const node = findWorkspaceTreeNode(state.tree.treeData, state.tree.selectedPath);
    if (!node || node.type !== "folder") return;
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, tree: { ...previous.tree, focusRootPath: node.path, expandedFolders: { ...previous.tree.expandedFolders, [node.path]: true }, }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        tree: {
          ...previous.tree,
          focusRootPath: node.path,
          expandedFolders: { ...previous.tree.expandedFolders, [node.path]: true },
        },
      }),
    );
    appendApplicationLog(`Entered Focus mode at '${node.path}'.`);
  };

  /** Restores the full workspace view by clearing the focus-root path.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !focusPath.
   */
  public clearFocusMode = (): void => {
    const focusPath = applicationStore.getSnapshot().tree.focusRootPath;
    if (!focusPath) return;
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, tree: { ...previous.tree, focusRootPath: null } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({ ...previous, tree: { ...previous.tree, focusRootPath: null } }),
    );
    appendApplicationLog(`Exited Focus mode from '${focusPath}'.`);
  };

  /** Validates Add Node input against the current workspace and commits an immutable insertion with the new node selected.
   * @param input Validated command input or unknown external data to validate before use.
   * @returns No return value; applies the described interaction or side effect.
   */
  public addNode = (input: AddNodeInput): void => {
    const state = applicationStore.getSnapshot();
    const mutation = addWorkspaceTreeNode(
      state.tree.treeData,
      input,
      getWorkspaceFallbackLayer(state.workspace.configuration),
    );
    this.commitTree(mutation.tree, {
      selectedPath: mutation.selectedPath,
      expandedFolders: { ...state.tree.expandedFolders, [mutation.affectedPath]: true },
      focusRootPath: state.tree.focusRootPath,
      markUnsaved: true,
    });
    const node = findWorkspaceTreeNode(mutation.tree, mutation.selectedPath);
    appendApplicationLog(
      `Inserted ${node?.type ?? input.type} '${node?.name ?? input.name}' in '${mutation.affectedPath}'.`,
    );
  };

  /** Publishes a request to open Add Node for the selected or supplied target folder.
   * @param targetPath Typed targetPath input; defaults to null.
   * @returns No return value; applies the described interaction or side effect.
   */
  public requestAddNode = (targetPath: string | null = null): void => {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, addNodeRequest: { id: Date.now(), targetPath } }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        ui: { ...previous.ui, addNodeRequest: { id: Date.now(), targetPath } },
      }),
    );
  };
}

export type {
  CommitWorkspaceTree,
  WorkspaceTreeCommitOptions,
} from "runtime/workspace-tree-runtime.d";
