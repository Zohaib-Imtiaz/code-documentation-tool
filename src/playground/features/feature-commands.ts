import { loadLanguageMessages } from "core/Localization/Localization";
import { createVersionSnapshot, getNextVersionLabel } from "core/Versions/Versions";
import { applyWorkspaceRules } from "core/Workspace/Workspace.configuration";
import { parseWorkspaceSearchQuery } from "core/WorkspaceFilters/WorkspaceFilters";
import {
  addWorkspaceTreeNode,
  countWorkspaceTreeNodes,
  deleteWorkspaceTreeNode,
  findWorkspaceTreeNode,
  setWorkspaceFoldersExpanded,
  updateWorkspaceTreeNode,
} from "core/WorkspaceTree/WorkspaceTree";
import type { WorkspaceTreeMutation } from "core/WorkspaceTree/WorkspaceTree.d";
import type { FeatureCommands } from "playground/features/feature-lab.d";
import { createFeatureTree } from "playground/features/feature-state";
import { getHeaderSnapshot } from "runtime/version-runtime";
import type { ApplicationStore } from "state/application-store";

/** Supplies production core calculations behind feature-owned commands; disk, application preferences and version files are never touched.
 * @param store The isolated fixture's state source.
 * @param log The fixture-owned event stream.
 * @param confirm Consumer-owned confirmation using a shared AlertDialog.
 * @returns Command adapters for individually mounted features. Native disk integration stays on the application route.
 */
export function createFeatureCommands(
  store: ApplicationStore,
  log: (message: string) => void,
  confirm: (message: string) => Promise<boolean>,
): FeatureCommands {
  let languageRequest = 0;
  /** Publishes an immutable core mutation into only this fixture. Inputs: mutation and activity label. Returns: void. */
  const publish = (mutation: WorkspaceTreeMutation, message: string): void => {
    store.setState(
      /** Preserves non-tree feature state while publishing the new node count and selection. Inputs: state. Returns: fixture state. */ (
        state,
      ) => ({
        ...state,
        tree: { ...state.tree, treeData: mutation.tree, selectedPath: mutation.selectedPath },
        workspace: {
          ...state.workspace,
          nodeCount: countWorkspaceTreeNodes(mutation.tree),
          visibleNodeCount: countWorkspaceTreeNodes(mutation.tree),
          hasUnsavedChanges: true,
        },
      }),
    );
    log(message);
  };
  /** Selects a valid fixture path without changing another feature's store. Inputs: path. Returns: void. */
  const selectNode = (path: string): void => {
    store.setState(
      /** Publishes a selected path only if the fixture still contains it. Inputs: state. Returns: fixture selection. */ (
        state,
      ) =>
        findWorkspaceTreeNode(state.tree.treeData, path)
          ? { ...state, tree: { ...state.tree, selectedPath: path } }
          : state,
    );
    log(`Selected ${path}`);
  };
  /** Applies real filter parsing to the fixture state. Inputs: search query. Returns: void. */
  const applySearch = (query: string): void => {
    store.setState(
      /** Publishes parsed search criteria without altering application filters. Inputs: state. Returns: fixture state. */ (
        state,
      ) => ({
        ...state,
        filters: { ...state.filters, query, criteria: parseWorkspaceSearchQuery(query) },
      }),
    );
    log(`Search: ${query || "cleared"}`);
  };
  /** Focuses the current fixture folder, when valid. Returns: void. */
  const focusSelectedFolder = (): void => {
    const state = store.getSnapshot(),
      node = findWorkspaceTreeNode(state.tree.treeData, state.tree.selectedPath);
    if (node?.type === "folder")
      store.setState({ ...state, tree: { ...state.tree, focusRootPath: node.path } });
    log("Focus selected folder");
  };
  return {
    header: {
      /** Computes header/add-node/version props from only the current fixture snapshot. Returns: header snapshot. */
      getSnapshot: () => getHeaderSnapshot(store.getSnapshot()),
      /** Loads an independently owned fixture tree. Returns: void. */
      loadSampleProject: () => {
        const tree = createFeatureTree();
        publish(
          { tree, selectedPath: tree.path, affectedPath: tree.path },
          "Sample project loaded",
        );
      },
      /** Runs the production node-addition validation against the fixture. Inputs: node draft. Returns: void; invalid names throw. */
      addNode: (input) =>
        publish(
          addWorkspaceTreeNode(store.getSnapshot().tree.treeData, input),
          `Added ${input.name}`,
        ),
      /** Creates and selects a real core snapshot in fixture memory. Inputs: version notes. Returns: saved fixture snapshot; no files are written. */
      saveVersion: (input) => {
        const state = store.getSnapshot();
        if (!state.tree.treeData) throw new Error("Load a fixture workspace first.");
        const version = createVersionSnapshot({
          ...input,
          versionLabel: getNextVersionLabel(state.versions.items),
          treeData: state.tree.treeData,
          configuration: state.workspace.configuration,
          logs: state.activity.entries,
        });
        store.setState({
          ...state,
          versions: {
            items: [...state.versions.items, version],
            currentIndex: state.versions.items.length,
          },
          workspace: {
            ...state.workspace,
            versionLabel: version.versionLabel,
            hasUnsavedChanges: false,
          },
        });
        log(`Saved ${version.versionLabel}`);
        return version;
      },
      /** Restores the original storage index into this fixture without mutating the saved snapshot. Inputs: index. Returns: void. */
      loadVersion: (index) => {
        const state = store.getSnapshot(),
          version = state.versions.items[index];
        if (!version) throw new Error("Choose an available fixture version.");
        publish(
          {
            tree: structuredClone(version.treeData),
            selectedPath: version.treeData.path,
            affectedPath: version.treeData.path,
          },
          `Restored ${version.versionLabel}`,
        );
        store.setState(
          /** Restores fixture history selection and metadata from the chosen snapshot. Inputs: current state. Returns: restored state. */ (
            current,
          ) => ({
            ...current,
            versions: { ...current.versions, currentIndex: index },
            workspace: {
              ...current.workspace,
              versionLabel: version.versionLabel,
              configuration: {
                ...current.workspace.configuration,
                ...structuredClone(version.filterConfig),
              },
              hasUnsavedChanges: false,
            },
            activity: {
              versionLabel: version.versionLabel,
              entries: structuredClone(version.logs),
            },
          }),
        );
      },
      /** Records an import command without reading a user's workspace file. Inputs: fixture file. Returns: void. */
      importJson: (file) => log(`Import requested: ${file.name}`),
      /** Records export intent without creating application downloads. Returns: void. */
      exportJson: () => log("Export JSON requested"),
      /** Records markdown export intent without creating application downloads. Returns: void. */
      exportMarkdown: () => log("Export Markdown requested"),
    },
    toolbar: {
      applySearch,
      /** Logs the toolbar's filter request; a dedicated filter feature is separately available. Returns: void. */
      openFilterBuilder: () => log("Open filters requested"),
      /** Changes only the fixture's icon preset. Inputs: theme. Returns: void. */
      changeIconTheme: (theme) => {
        store.setState(
          /** Publishes a fixture icon preference and clears its simulated recovery error. Inputs: state. Returns: state. */ (
            state,
          ) => ({
            ...state,
            user: { ...state.user, settings: { ...state.user.settings, iconTheme: theme } },
            ui: {
              ...state.ui,
              iconHydration: { status: "ready", packId: "", message: "", missingAssets: 0 },
            },
          }),
        );
        log(`Icon theme: ${theme}`);
      },
      /** Logs the toolbar's manager request without mounting another feature. Returns: void. */
      openCustomIconManager: () => log("Manage custom icons requested"),
      /** Logs the toolbar's tag-manager request. Returns: void. */
      openTagManager: () => log("Manage tags requested"),
      /** Updates all fixture branches using the production expansion calculation. Inputs: expanded. Returns: void. */
      setAllFoldersExpanded: (expanded) => {
        store.setState(
          /** Replaces the fixture expansion map. Inputs: state. Returns: state. */ (state) => ({
            ...state,
            tree: {
              ...state.tree,
              expandedFolders: setWorkspaceFoldersExpanded(state.tree.treeData, expanded),
            },
          }),
        );
        log(expanded ? "Expanded all folders" : "Collapsed all folders");
      },
      /** Logs the toolbar's queue request. Returns: void. */
      openDocumentationQueue: () => log("Open documentation queue requested"),
    },
    tree: {
      selectNode,
      applySearch,
      focusSelectedFolder,
      /** Toggles the chosen fixture branch. Inputs: path. Returns: void. */
      toggleFolder: (path) =>
        store.setState(
          /** Preserves other branch choices. Inputs: state. Returns: updated expansion. */ (
            state,
          ) => ({
            ...state,
            tree: {
              ...state.tree,
              expandedFolders: {
                ...state.tree.expandedFolders,
                [path]: !state.tree.expandedFolders[path],
              },
            },
          }),
        ),
      /** Stores logical keyboard focus separately from selection. Inputs: path. Returns: void. */
      setKeyboardFocus: (path) =>
        store.setState(
          /** Changes only the fixture focus path. Inputs: state. Returns: state. */ (state) => ({
            ...state,
            tree: { ...state.tree, keyboardFocusPath: path },
          }),
        ),
      /** Clears only fixture focus mode. Returns: void. */
      clearFocusMode: () =>
        store.setState(
          /** Preserves selection while clearing the focused root. Inputs: state. Returns: state. */ (
            state,
          ) => ({ ...state, tree: { ...state.tree, focusRootPath: null } }),
        ),
      /** Requests a fixture details edit without dispatching a global runtime action. Returns: void. */
      requestDetailsEdit: () => log("Edit details requested"),
    },
    details: {
      /** Derives node metadata and dropdown options from only fixture memory. Returns: details snapshot. */
      getSnapshot: () => {
        const state = store.getSnapshot(),
          header = getHeaderSnapshot(state);
        return {
          node: findWorkspaceTreeNode(state.tree.treeData, state.tree.selectedPath),
          hasWorkspace: Boolean(state.tree.treeData),
          hasDisk: true,
          isRoot: state.tree.selectedPath === state.tree.treeData?.path,
          layers: header.layers,
          contentTags: header.contentTags,
        };
      },
      /** Provides deterministic file content for isolated preview tests. Inputs: selected path. Returns: resolved text preview. */
      getFilePreview: async (path) => ({
        kind: "text",
        text: `// Isolated fixture: ${path}\nexport const message = "Feature preview";`,
      }),
      /** Owns no object URLs, so fixture cleanup requires no resources. Returns: void. */
      releaseFilePreview: () => {},
      /** Saves through real immutable rename/metadata validation. Inputs: node draft. Returns: void. */
      save: (input) => {
        const state = store.getSnapshot();
        publish(
          updateWorkspaceTreeNode(
            state.tree.treeData,
            state.tree.selectedPath,
            input,
            new Set(Object.keys(state.workspace.configuration.layers)),
            new Set(Object.keys(state.workspace.configuration.contentTags)),
          ),
          `Saved details: ${input.name}`,
        );
      },
      /** Waits for a shared confirmation before applying core deletion to the fixture. Returns: completion promise. */
      deleteSelected: async () => {
        const state = store.getSnapshot();
        if (await confirm(`Delete ${state.tree.selectedPath}?`))
          publish(
            deleteWorkspaceTreeNode(state.tree.treeData, state.tree.selectedPath),
            "Deleted fixture node",
          );
      },
      /** Records copy intent without writing a user's actual workspace path. Returns: void. */
      copySelectedPath: () => log(`Copy path: ${store.getSnapshot().tree.selectedPath}`),
      /** Records fixture download intent without accessing disk. Returns: void. */
      downloadSelectedFile: () => log("Download fixture file requested"),
      focusSelectedFolder,
      selectNode,
      /** Logs add-node intent; its isolated dialog is separately available. Returns: void. */
      openAddNode: () => log("Add node requested"),
    },
    tags: {
      /** Applies a rule-confirmation choice to this fixture only. Inputs: enabled. Returns: void. */
      setRuleDeletionConfirmation: (enabled) =>
        store.setState(
          /** Retains all fixture rules while updating the user's applied preference. Inputs: state. Returns: state. */ (
            state,
          ) => ({
            ...state,
            user: {
              ...state.user,
              settings: { ...state.user.settings, confirmRuleDeletion: enabled },
            },
            ui: { ...state.ui, preferences: { ...state.ui.preferences, dirty: true } },
          }),
        ),
      /** Closes only this fixture's tag manager. Returns: void. */
      close: () =>
        store.setState(
          /** Changes only the fixture manager visibility. Inputs: state. Returns: state. */ (
            state,
          ) => ({ ...state, ui: { ...state.ui, tagManagerOpen: false } }),
        ),
      /** Applies real matching rules and publishes exact fixture changes. Inputs: configuration draft. Returns: rule result, without disk persistence. */
      save: (input) => {
        const state = store.getSnapshot(),
          configuration = { ...state.workspace.configuration, ...input };
        if (!state.tree.treeData)
          throw new Error("Load a fixture workspace before updating rules.");
        const result = applyWorkspaceRules(configuration, state.tree.treeData);
        store.setState({
          ...state,
          workspace: { ...state.workspace, configuration },
          tree: { ...state.tree, treeData: result.treeData },
        });
        log(
          `Applied rules: ${result.layerChanges.length} layer changes, ${result.contentTagChanges.length} tag changes`,
        );
        return result;
      },
    },
    settings: {
      /** Changes only the fixture language. Inputs: language. Returns: void; no application persistence. */
      setLanguage: async (language) => {
        const request = ++languageRequest;
        const owner = store.getSnapshot().user.userId;
        await loadLanguageMessages(language);
        if (request !== languageRequest || store.getSnapshot().user.userId !== owner) return;
        store.setState(
          /** Retains other fixture fields while applying the selected language. Inputs: state. Returns: fixture state. */ (
            state,
          ) => ({
            ...state,
            user: { ...state.user, settings: { ...state.user.settings, language } },
          }),
        );
      },
      /** Applies only this fixture's confirmation preference without touching production persistence. Inputs: enabled. Returns: void. */
      setRuleDeletionConfirmation: (enabled) =>
        store.setState(
          /** Preserves fixture provenance while updating applied preferences. Inputs: state. Returns: fixture state. */ (
            state,
          ) => ({
            ...state,
            user: {
              ...state.user,
              settings: { ...state.user.settings, confirmRuleDeletion: enabled },
            },
            ui: { ...state.ui, preferences: { ...state.ui.preferences, dirty: true } },
          }),
        ),
      hasWorkspacePersistence: false,
      /** Saves only fixture preferences. Inputs: settings. Returns: void. */
      save: (settings) => {
        store.setState(
          /** Replaces only this fixture's settings and saved flag. Inputs: state. Returns: state. */ (
            state,
          ) => ({
            ...state,
            user: { userId: settings.userId, settings },
            ui: {
              ...state.ui,
              preferences: {
                dirty: false,
                saving: false,
                error: "",
                savedProfile: {
                  source: "browser storage",
                  settings: structuredClone(settings),
                  diskStatus: "unavailable",
                  diskSettings: null,
                },
              },
            },
          }),
        );
        log(`Saved settings for ${settings.userId}`);
      },
      /** Switches a fixture identity without browser or workspace persistence. Inputs: user id. Returns: void. */
      switchUser: (userId) => {
        store.setState(
          /** Preserves fixture preferences while changing identity. Inputs: state. Returns: state. */ (
            state,
          ) => ({
            ...state,
            user: { userId, settings: { ...state.user.settings, userId } },
            ui: {
              ...state.ui,
              preferences: {
                dirty: false,
                saving: false,
                error: "",
                savedProfile: {
                  source: "defaults",
                  settings: null,
                  diskStatus: "unavailable",
                  diskSettings: null,
                },
              },
            },
          }),
        );
        log(`Switched user: ${userId}`);
      },
    },
    queue: {
      log,
      /** Pins initial queue ordering when its analysis completes. Inputs: root path and analyzed items. Returns: void. */
      initializeQueueOrder: (rootPath, items) =>
        store.setState(
          /** Avoids reordering an already-open fixture queue. Inputs: state. Returns: initialized or unchanged state. */ (
            state,
          ) =>
            state.documentation.queue.orderedPaths.length
              ? state
              : {
                  ...state,
                  documentation: {
                    ...state.documentation,
                    queue: {
                      ...state.documentation.queue,
                      rootPath,
                      orderedPaths: items.map(
                        /** Keeps analysis order as stable path identities. Inputs: work item. Returns: path. */ (
                          item,
                        ) => item.path,
                      ),
                    },
                  },
                },
        ),
      /** Pins the selected item while it is inspected. Inputs: path, index and item snapshot. Returns: void. */
      setActiveQueueItem: (activePath, activeIndex, activeSnapshot) =>
        store.setState(
          /** Publishes only active queue metadata. Inputs: state. Returns: state. */ (state) => ({
            ...state,
            documentation: {
              ...state.documentation,
              queue: { ...state.documentation.queue, activePath, activeIndex, activeSnapshot },
            },
          }),
        ),
      /** Closes only the fixture queue. Returns: void. */
      closeQueue: () =>
        store.setState(
          /** Retains queue data after closing. Inputs: state. Returns: state. */ (state) => ({
            ...state,
            documentation: {
              ...state.documentation,
              queue: { ...state.documentation.queue, open: false },
            },
          }),
        ),
      /** Updates the fixture queue search. Inputs: query. Returns: void. */
      setQueueQuery: (query) =>
        store.setState(
          /** Preserves stable selection/order during filtering. Inputs: state. Returns: state. */ (
            state,
          ) => ({
            ...state,
            documentation: {
              ...state.documentation,
              queue: { ...state.documentation.queue, query },
            },
          }),
        ),
    },
  };
}
