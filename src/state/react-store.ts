import type { BackgroundTask } from "core/BackgroundTasks/worker-pool.d";
import { useContext, useSyncExternalStore } from "react";
import { applicationStore, type ApplicationState } from "state/application-store";
import { ApplicationStoreContext } from "state/application-store-context";
import { backgroundTaskStore } from "state/background-task-store";
import { iconCopyTaskStore } from "state/icon-copy-store";
import type { IconCopyTaskState } from "state/icon-copy-store.d";

/** Subscribes a React consumer to the neutral application store through useSyncExternalStore.
 * @returns ApplicationState produced by the described calculation or render.
 */
export function useApplicationStore(): ApplicationState {
  const store = useContext(ApplicationStoreContext) ?? applicationStore;
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

/** Subscribes to a selected snapshot slice so unrelated store mutations can retain the consumer’s selected reference.
 * @param selector Typed selector input.
 * @returns T produced by the described calculation or render.
 */
export function useApplicationSelector<T>(selector: (state: ApplicationState) => T): T {
  const store = useContext(ApplicationStoreContext) ?? applicationStore;
  return useSyncExternalStore(
    store.subscribe,
    /** Reads the selected value from this consumer's owned state source. Returns: the current selection. */ () =>
      selector(store.getSnapshot()),
    /** Supplies the same state source during server rendering. Returns: the current selection. */ () =>
      selector(store.getSnapshot()),
  );
}

/** Subscribes React task UI to the neutral background-task status store.
 * @returns readonly BackgroundTask[] produced by the described calculation or render.
 */
export function useApplicationTasks(): readonly BackgroundTask[] {
  return useSyncExternalStore(
    backgroundTaskStore.subscribe,
    backgroundTaskStore.getSnapshot,
    backgroundTaskStore.getSnapshot,
  );
}

/** Subscribes copy presentation to task state independently of the icon-management dialog.
 * @returns Current task state; a minimized or unmounted dialog never cancels the task.
 */
export function useApplicationIconCopy(): IconCopyTaskState | null {
  return useSyncExternalStore(
    iconCopyTaskStore.subscribe,
    iconCopyTaskStore.getSnapshot,
    iconCopyTaskStore.getSnapshot,
  );
}
