import type { DocumentationConfiguration } from "core/Documentation/Documentation";
import {
  getDocumentationHealth,
  getDocumentationWorkItems,
} from "core/Documentation/Documentation";
import { getDocumentationCache } from "core/Documentation/documentation-cache";
import { countWorkspaceTreeNodes, findWorkspaceTreeNode } from "core/WorkspaceTree/WorkspaceTree";
import { getConnectionRevision, subscribeConnectionChanges } from "filesystem/browser-filesystem";
import { workspaceWorkerPool } from "runtime/background-task-runtime";
import type {
  DocumentationPreviousResult,
  DocumentationResource,
  DocumentationResourceSnapshot,
  DocumentationViewSnapshot,
} from "runtime/documentation-resource.d";
import type { DirectoryNode } from "state/application-store";
import { applicationStore } from "state/application-store";

export const WORKER_NODE_THRESHOLD = 25_000;
const resources = new WeakMap<object, WeakMap<DirectoryNode, DocumentationResource>>();
const emptyResult = { health: getDocumentationHealth(null), items: [] };
const emptySnapshot: DocumentationResourceSnapshot = {
  status: "ready",
  result: emptyResult,
  error: null,
};
const empty: DocumentationResource = {
  /** Implements subscribe within runtime/documentation-resource; produces () => undefined. No arguments. Returns: () => undefined. */ subscribe:

      () =>
      /** Runs the local callback; produces undefined. No arguments. Returns: undefined. */ () =>
        undefined,
  /** Implements getSnapshot within runtime/documentation-resource; produces emptySnapshot. No arguments. Returns: DocumentationResourceSnapshot. */ getSnapshot:
    () => emptySnapshot,
  /** Implements load within runtime/documentation-resource; produces undefined. No arguments. Returns: undefined. */ load: () =>
    undefined,
  /** Implements retry within runtime/documentation-resource; produces undefined. No arguments. Returns: undefined. */ retry:
    () => undefined,
};

/** Returns the cached documentation resource for a tree/configuration pair, with lazy loading, cancellation, retry and current-input publication guards.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns DocumentationResource produced by the described calculation or render.
 * @remarks Branches on !root; !byRoot; cached. Assignments: byRoot.
 */
export function getDocumentationResource(
  root: DirectoryNode | null,
  configuration: DocumentationConfiguration,
): DocumentationResource {
  if (!root) return empty;
  const cache = getDocumentationCache(configuration);
  let byRoot = resources.get(cache);
  if (!byRoot) {
    byRoot = new WeakMap();
    resources.set(cache, byRoot);
  }
  const cached = byRoot.get(root);
  if (cached) return cached;
  const small = countWorkspaceTreeNodes(root) < WORKER_NODE_THRESHOLD;
  let snapshot: DocumentationResourceSnapshot = small
    ? {
        status: "ready",
        result: {
          health: getDocumentationHealth(root, configuration),
          items: getDocumentationWorkItems(root, configuration),
        },
        error: null,
      }
    : { status: "idle", result: null, error: null };
  const listeners = new Set<() => void>();

  /** Implements publish within runtime/documentation-resource; delegates to listeners.forEach.
   * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Assignments: snapshot.
   */
  const publish = (value: DocumentationResourceSnapshot): void => {
    snapshot = value;
    listeners.forEach(
      /** Runs the listeners.forEach; produces listener(). Inputs: listener. Returns: void; effect only. */ (
        listener,
      ) => listener(),
    );
  };
  const resource: DocumentationResource = {
    /** Implements subscribe within runtime/documentation-resource; produces () => listeners.delete(listener).
     * @param listener Subscriber to notify after a relevant snapshot or connection change.
     * @returns () => boolean produced by the described calculation or render.
     */
    subscribe(listener) {
      listeners.add(listener);
      return /** Runs the returned cleanup/subscription callback; produces listeners.delete(listener). No arguments. Returns: boolean. */ () =>
        listeners.delete(listener);
    },
    /** Implements getSnapshot within runtime/documentation-resource; produces snapshot. No arguments. Returns: DocumentationResourceSnapshot. */ getSnapshot:
      () => snapshot,

    /** Implements retry within runtime/documentation-resource; delegates to publish, resource.load.
     * @returns No return value; applies the described interaction or side effect.
     * @remarks Branches on snapshot.status === "error".
     */
    retry() {
      if (snapshot.status === "error") {
        publish({ status: "idle", result: null, error: null });
        resource.load();
      }
    },

    /** Implements load within runtime/documentation-resource; delegates to applicationStore.getSnapshot, getConnectionRevision, isCurrent, applicationStore.subscribe, subscribeConnectionChanges.
     * @returns No return value; applies the described interaction or side effect.
     * @remarks Branches on snapshot.status !== "idle"; !isCurrent().
     */
    load() {
      if (snapshot.status !== "idle") return;
      const state = applicationStore.getSnapshot(),
        controller = new AbortController(),
        connection = getConnectionRevision();

      /** Implements isCurrent within runtime/documentation-resource; produces connection === getConnectionRevision() && findWorkspaceTreeNode(current.tree.treeData, root.path) === root && current.workspace.configuration.layers === config….
       * @returns boolean produced by the described calculation or render.
       */
      const isCurrent = (): boolean => {
        const current = applicationStore.getSnapshot();
        return (
          connection === getConnectionRevision() &&
          findWorkspaceTreeNode(current.tree.treeData, root.path) === root &&
          current.workspace.configuration.layers === configuration.layers &&
          current.workspace.configuration.contentTags === configuration.contentTags
        );
      };
      if (!isCurrent()) return;
      const stopState = applicationStore.subscribe(
        /** Runs the applicationStore.subscribe callback; delegates to isCurrent, controller.abort. No arguments. Returns: void; effect only. Guards: !isCurrent(). */ () => {
          if (!isCurrent()) controller.abort();
        },
      );
      const stopConnection = subscribeConnectionChanges(
        /** Runs the subscribeConnectionChanges callback; produces controller.abort(). No arguments. Returns: void; effect only. */ () =>
          controller.abort(),
      );

      /** Implements stop within runtime/documentation-resource; delegates to stopState, stopConnection.
       * @returns No return value; applies the described interaction or side effect.
       */
      const stop = (): void => {
        stopState();
        stopConnection();
      };
      publish({ status: "loading", result: null, error: null });
      void workspaceWorkerPool
        .run(
          "documentation",
          { root, configuration },
          {
            title: `Documentation: ${root.name}`,
            revision: `${connection}:${state.workspace.rootName ?? "workspace"}:${root.path}:${Date.now()}`,
            isCurrent,
            signal: controller.signal,
          },
        )
        .then(
          /** Runs the promise then continuation; delegates to isCurrent, cache.health.set, cache.items.set, publish. Inputs: result. Returns: void; effect only. Guards: !isCurrent(). */ (
            result,
          ) => {
            if (!isCurrent()) return;
            cache.health.set(root, result.health);
            cache.items.set(root, result.items);
            publish({ status: "ready", result, error: null });
          },
        )
        .catch(
          /** Runs the promise catch continuation; delegates to isCurrent, publish, String. Inputs: reason. Returns: void; effect only. */ (
            reason: unknown,
          ) => {
            const aborted = reason instanceof Error && reason.name === "AbortError";
            const userCancelled = aborted && !controller.signal.aborted && isCurrent();
            publish({
              status: aborted && !userCancelled ? "idle" : "error",
              result: null,
              error: userCancelled
                ? "Documentation calculation cancelled. Retry when ready."
                : aborted
                  ? null
                  : reason instanceof Error
                    ? reason.message
                    : String(reason),
            });
          },
        )
        .finally(stop);
    },
  };
  byRoot.set(root, resource);
  return resource;
}

/** Preserves previous documentation results only for the same root path and color configuration while a refresh is pending; exposes stale/error status to the UI.
 * @param snapshot Typed snapshot input.
 * @param path Root-relative node or asset path used by this operation.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @param previous Typed previous input.
 * @returns DocumentationViewSnapshot produced by the described calculation or render.
 */
export function resolveDocumentationView(
  snapshot: DocumentationResourceSnapshot,
  path: string | null,
  configuration: DocumentationConfiguration,
  previous: DocumentationPreviousResult,
): DocumentationViewSnapshot {
  const sameScope =
    previous.path === path &&
    previous.configuration.layers === configuration.layers &&
    previous.configuration.contentTags === configuration.contentTags;
  const result = snapshot.result ?? (sameScope ? previous.result : null);
  return { ...snapshot, result, refreshing: snapshot.result === null && result !== null };
}
