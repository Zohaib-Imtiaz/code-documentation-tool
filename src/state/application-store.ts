import { cloneWorkspaceRuleMap } from "core/Workspace/Workspace.configuration";
import { DEFAULT_LAYERS, DEFAULT_LAYER_RULES } from "defaults/architectural-layers";
import { DEFAULT_CONTENT_TAGS, DEFAULT_CONTENT_TAG_RULES } from "defaults/content-tags";
import type { ApplicationState, Listener, StateUpdater } from "state/application-store.d";

export class ApplicationStore {
  private state: ApplicationState;
  private readonly listeners = new Set<Listener>();

  /** Constructs ApplicationStore and initializes its owned resources and collaborators; construction does not imply automatic persistence.
   * @param initialState Typed initialState input.
   * @returns ApplicationStore produced by the described calculation or render.
   * @remarks Assignments: this.state.
   */
  public constructor(initialState: ApplicationState) {
    this.state = initialState;
  }

  /** Returns the last published application snapshot by reference; consumers must treat it as read-only and mutate through commands or setState.
   * @returns ApplicationState produced by the described calculation or render.
   */
  public getSnapshot = (): ApplicationState => this.state;

  /** Registers a synchronous store subscriber and returns an idempotent removal callback. Subscription does not mutate or replay state.
   * @param listener Subscriber to notify after a relevant snapshot or connection change.
   * @returns (() => void) produced by the described calculation or render.
   */
  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return /** Runs the returned cleanup/subscription callback; produces this.listeners.delete(listener). No arguments. Returns: boolean. */ () =>
      this.listeners.delete(listener);
  };

  /** Applies a value or updater, retains identity for no change and synchronously notifies each subscriber after publishing the new snapshot.
   * @param updater Typed updater input.
   * @returns ApplicationState produced by the described calculation or render.
   * @remarks Branches on !nextState || nextState === this.state. Assignments: this.state.
   */
  public setState = (updater: StateUpdater): ApplicationState => {
    const nextState = typeof updater === "function" ? updater(this.state) : updater;
    if (!nextState || nextState === this.state) return this.state;
    this.state = nextState;
    this.listeners.forEach(
      /** Runs the this.listeners.forEach; produces listener(). Inputs: listener. Returns: void; effect only. */ (
        listener,
      ) => listener(),
    );
    return this.state;
  };
}

export const initialApplicationState: ApplicationState = {
  user: {
    userId: "user_default",
    settings: {
      userId: "user_default",
      theme: "dark",
      language: "en",
      iconTheme: "lucide",
      customIconMap: {},
      customIconBasePath: "",
      customIconPackId: "",
      customIconPackName: "",
      customIconPackNickname: "",
      customIconPackMappingFile: "",
    },
  },
  workspace: {
    nodeCount: 0,
    visibleNodeCount: 0,
    versionLabel: "Unloaded",
    syncStatus: "Synced",
    hasUnsavedChanges: false,
    diskStatus: "Disk: Unbound",
    connectionStatus: "unbound",
    rootName: null,
    configuration: {
      layers: { ...DEFAULT_LAYERS },
      contentTags: { ...DEFAULT_CONTENT_TAGS },
      layerRules: cloneWorkspaceRuleMap(DEFAULT_LAYER_RULES),
      contentTagRules: cloneWorkspaceRuleMap(DEFAULT_CONTENT_TAG_RULES),
      scanExcludes: "node_modules, .git, dist, build, .next, coverage, .DS_Store, target, vendor",
      parseGitignore: true,
    },
    onboarding: null,
    rescan: null,
  },
  ui: {
    theme: "dark",
    preferences: { dirty: false, saving: false, error: "" },
    iconHydration: { status: "idle", packId: "", message: "", missingAssets: 0 },
    addNodeRequest: null,
    detailsEditRequestId: 0,
    customIconManagerOpen: false,
    tagManagerOpen: false,
    feedback: null,
  },
  tree: {
    treeData: null,
    selectedPath: null,
    expandedFolders: {},
    focusRootPath: null,
    visibleCount: 0,
    keyboardFocusPath: null,
  },
  filters: {
    query: "",
    criteria: {
      text: [],
      type: "",
      layer: "",
      content: [],
      ext: "",
      path: "",
      name: "",
      undocumented: false,
      untagged: false,
      unassigned: false,
    },
    previousExpandedFolders: null,
  },
  documentation: {
    statusOpen: false,
    workspaceHealthOpen: false,
    queue: {
      open: false,
      scope: "all",
      query: "",
      activePath: null,
      activeIndex: -1,
      rootPath: null,
      orderedPaths: [],
      activeSnapshot: null,
    },
  },
  activity: {
    versionLabel: "Unloaded",
    entries: [],
  },
  versions: {
    items: [],
    currentIndex: -1,
  },
};

export const applicationStore = new ApplicationStore(initialApplicationState);

/** Updates the neutral application store and synchronously notifies subscribers only when snapshot identity changes.
 * @param updater Typed updater input.
 * @returns ApplicationState produced by the described calculation or render.
 * @remarks Publishes application state and may synchronously notify subscribers.
 */
export function setApplicationState(updater: StateUpdater): ApplicationState {
  return applicationStore.setState(updater);
}

export type {
  ApplicationActivityEntry,
  ApplicationState,
  DirectoryNode,
  DirectoryNodeView,
  NodeType,
  TreeUiState,
} from "state/application-store.d";
