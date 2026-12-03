import { createVersionSnapshot } from "core/Versions/Versions";
import {
  countWorkspaceTreeNodes,
  setWorkspaceFoldersExpanded,
} from "core/WorkspaceTree/WorkspaceTree";
import type { FeatureScenario } from "playground/features/feature-lab.d";
import { initialApplicationState } from "state/application-store";
import type { ApplicationState, DirectoryNode } from "state/application-store.d";

/** Creates a small deterministic project with both documented and unresolved nodes.
 * @returns An independently owned mutable fixture tree, never the application's working tree.
 */
export function createFeatureTree(): DirectoryNode {
  return {
    name: "playground",
    path: "playground",
    type: "folder",
    layer: "Frontend",
    description: "Feature fixture",
    purpose: "Exercises feature interactions",
    children: [
      {
        name: "src",
        path: "playground/src",
        type: "folder",
        layer: "Frontend",
        children: [
          {
            name: "App.tsx",
            path: "playground/src/App.tsx",
            type: "file",
            layer: "Frontend",
            contentTags: ["Frontend"],
            description: "Application entry",
            purpose: "Renders the interface",
          },
          {
            name: "config.ts",
            path: "playground/src/config.ts",
            type: "file",
            layer: "Config",
            contentTags: ["Config"],
          },
        ],
      },
      {
        name: "README.md",
        path: "playground/README.md",
        type: "file",
        layer: "Frontend",
        contentTags: [],
        description: "Project guide",
      },
    ],
  };
}

/** Seeds a feature-owned store with a chosen state, deliberately unsorted versions and enough activity to test truncation and full logs.
 * @param scenario Ready data, an empty workspace, a connecting header, or recoverable icon failure.
 * @param theme Initial interface palette, read by feature selectors without saving preferences.
 * @returns A deeply independent state source; caller may edit or reset it without touching application persistence.
 */
export function createFeatureState(
  scenario: FeatureScenario,
  theme: "light" | "dark",
): ApplicationState {
  const state = structuredClone(initialApplicationState);
  state.ui.theme = theme;
  state.user.settings.theme = theme;
  if (scenario === "empty") return state;
  const saved = structuredClone(state.user.settings);
  saved.theme = "dark";
  state.ui.preferences = {
    dirty: theme !== saved.theme,
    saving: false,
    error: "",
    savedProfile: {
      source: "browser storage",
      settings: saved,
      diskStatus: "unavailable",
      diskSettings: null,
    },
  };
  const tree = createFeatureTree();
  state.tree = {
    ...state.tree,
    treeData: tree,
    selectedPath: "playground/src/App.tsx",
    keyboardFocusPath: tree.path,
    expandedFolders: setWorkspaceFoldersExpanded(tree, true),
  };
  const nodeCount = countWorkspaceTreeNodes(tree);
  state.workspace = {
    ...state.workspace,
    nodeCount,
    visibleNodeCount: nodeCount,
    rootName: tree.name,
    versionLabel: "v3.0",
    diskStatus: "Disk: Bound",
    connectionStatus: scenario === "busy" ? "connecting" : "connected",
    syncStatus: scenario === "busy" ? "Connecting" : "Synced",
  };
  state.activity.entries = Array.from(
    { length: 8 },
    /** Creates deterministic, color-coded activity for truncation and scrolling tests. Inputs: unused value and index. Returns: activity entry. */ (
      _,
      index,
    ) => ({
      timestamp: `2026-10-06T10:0${index}:00Z`,
      userId: "playground",
      text: `${index % 2 ? "Updated documentation" : "Added node"} playground/src/item-${index}.tsx`,
    }),
  );
  state.activity.versionLabel = "v3.0";
  state.versions = {
    currentIndex: 1,
    items: [1, 3, 2].map(
      /** Creates a saved fixture snapshot without disk writes. Inputs: numeric version. Returns: independent snapshot. */ (
        number,
      ) =>
        createVersionSnapshot({
          versionLabel: `v${number}.0`,
          treeData: tree,
          configuration: state.workspace.configuration,
          logs: state.activity.entries,
          timestamp: `2026-10-0${number}T10:00:00Z`,
          intent: `Version ${number} intent`,
          done: `Version ${number} complete`,
          persisted: true,
        }),
    ),
  };
  if (scenario === "error")
    state.ui.iconHydration = {
      status: "error",
      packId: "fixture",
      message: "Fixture icon pack could not be restored. Choose another preset.",
      missingAssets: 0,
    };
  return state;
}
