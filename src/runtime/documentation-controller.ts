import {
  getDocumentationScopeRoot,
  type DocumentationScope,
  type DocumentationWorkItem,
} from "core/Documentation/Documentation";
import { getDocumentationResource } from "runtime/documentation-resource";
import { applicationStore, setApplicationState } from "state/application-store";

export const documentationController = {
  /** Implements openStatus within runtime/documentation-controller; completes the local control-flow step.
   * @returns No return value; applies the described interaction or side effect.
   */
  openStatus(): void {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { ...previous.documentation, statusOpen: true, workspaceHealthOpen: false }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: { ...previous.documentation, statusOpen: true, workspaceHealthOpen: false },
      }),
    );
  },

  /** Implements closeStatus within runtime/documentation-controller; completes the local control-flow step.
   * @returns No return value; applies the described interaction or side effect.
   */
  closeStatus(): void {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { ...previous.documentation, statusOpen: false }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: { ...previous.documentation, statusOpen: false },
      }),
    );
  },

  /** Implements openWorkspaceHealth within runtime/documentation-controller; completes the local control-flow step.
   * @returns No return value; applies the described interaction or side effect.
   */
  openWorkspaceHealth(): void {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { ...previous.documentation, statusOpen: false, workspaceHealthOpen: true }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: { ...previous.documentation, statusOpen: false, workspaceHealthOpen: true },
      }),
    );
  },

  /** Implements closeWorkspaceHealth within runtime/documentation-controller; completes the local control-flow step.
   * @returns No return value; applies the described interaction or side effect.
   */
  closeWorkspaceHealth(): void {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { ...previous.documentation, workspaceHealthOpen: false }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: { ...previous.documentation, workspaceHealthOpen: false },
      }),
    );
  },

  /** Implements openQueue within runtime/documentation-controller; delegates to applicationStore.getSnapshot, getDocumentationScopeRoot, getDocumentationResource(root, current.workspace.configuration).getSnapshot, getDocumentationResource.
   * @param scope Typed scope input; defaults to "all".
   * @returns No return value; applies the described interaction or side effect.
   */
  openQueue(scope: DocumentationScope = "all"): void {
    const current = applicationStore.getSnapshot();
    const root = getDocumentationScopeRoot(
      current.tree.treeData,
      scope,
      current.tree.selectedPath,
      current.tree.focusRootPath,
    );
    const items =
      getDocumentationResource(root, current.workspace.configuration).getSnapshot().result?.items ??
      [];
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { statusOpen: false, workspaceHealthOpen: false, queue: { open: true, scope, query: "", activePath: null, activeIndex: -1, rootP…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: {
          statusOpen: false,
          workspaceHealthOpen: false,
          queue: {
            open: true,
            scope,
            query: "",
            activePath: null,
            activeIndex: -1,
            rootPath: root?.path ?? null,
            orderedPaths: items.map(
              /** Runs the items.map; produces item.path. Inputs: item. Returns: string. */ (
                item,
              ) => item.path,
            ),
            activeSnapshot: null,
          },
        },
      }),
    );
  },

  /** Implements initializeQueueOrder within runtime/documentation-controller; completes the local control-flow step.
   * @param rootPath Typed rootPath input.
   * @param items Ordered consumer items; their identity and order determine rendered or navigation positions.
   * @returns No return value; applies the described interaction or side effect.
   */
  initializeQueueOrder(rootPath: string, items: readonly DocumentationWorkItem[]): void {
    setApplicationState(
      /** Computes the next ApplicationState state from previous.documentation.queue.open && previous.documentation.queue.rootPath === rootPath && !previous.documentation.queue.orderedPaths.length && items.length ? …; preserves unchanged fields through the returned value. Inputs: previous. Returns: ApplicationState. */ (
        previous,
      ) =>
        previous.documentation.queue.open &&
        previous.documentation.queue.rootPath === rootPath &&
        !previous.documentation.queue.orderedPaths.length &&
        items.length
          ? {
              ...previous,
              documentation: {
                ...previous.documentation,
                queue: {
                  ...previous.documentation.queue,
                  orderedPaths: items.map(
                    /** Runs the items.map; produces item.path. Inputs: item. Returns: string. */ (
                      item,
                    ) => item.path,
                  ),
                },
              },
            }
          : previous,
    );
  },

  /** Implements closeQueue within runtime/documentation-controller; completes the local control-flow step.
   * @returns No return value; applies the described interaction or side effect.
   */
  closeQueue(): void {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { ...previous.documentation, queue: { ...previous.documentation.queue, open: false } }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: {
          ...previous.documentation,
          queue: { ...previous.documentation.queue, open: false },
        },
      }),
    );
  },

  /** Implements setQueueQuery within runtime/documentation-controller; completes the local control-flow step.
   * @param query Typed query input.
   * @returns No return value; applies the described interaction or side effect.
   */
  setQueueQuery(query: string): void {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { ...previous.documentation, queue: { ...previous.documentation.queue, query, activePath: null, activeIndex: -1, activeSnapshot:…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: {
          ...previous.documentation,
          queue: {
            ...previous.documentation.queue,
            query,
            activePath: null,
            activeIndex: -1,
            activeSnapshot: null,
          },
        },
      }),
    );
  },

  /** Implements setActiveQueueItem within runtime/documentation-controller; completes the local control-flow step.
   * @param activePath Typed activePath input.
   * @param activeIndex Typed activeIndex input.
   * @param activeSnapshot Typed activeSnapshot input; defaults to null.
   * @returns No return value; applies the described interaction or side effect.
   */
  setActiveQueueItem(
    activePath: string | null,
    activeIndex: number,
    activeSnapshot: DocumentationWorkItem | null = null,
  ): void {
    setApplicationState(
      /** Computes the next ApplicationState state from ({ ...previous, documentation: { ...previous.documentation, queue: { ...previous.documentation.queue, activePath, activeIndex, activeSnapshot }, }, }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) => ({
        ...previous,
        documentation: {
          ...previous.documentation,
          queue: { ...previous.documentation.queue, activePath, activeIndex, activeSnapshot },
        },
      }),
    );
  },
};
