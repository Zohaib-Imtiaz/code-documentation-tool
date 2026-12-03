import type { BackgroundTask } from "core/BackgroundTasks/worker-pool.d";
const listeners = new Set<() => void>();
let tasks: readonly BackgroundTask[] = [];
export const backgroundTaskStore = {
  /** Implements subscribe within state/background-task-store; produces () => listeners.delete(listener).
   * @param listener Subscriber to notify after a relevant snapshot or connection change.
   * @returns () => void produced by the described calculation or render.
   */
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return /** Runs the returned cleanup/subscription callback; produces listeners.delete(listener). No arguments. Returns: boolean. */ () =>
      listeners.delete(listener);
  },

  /** Implements getSnapshot within state/background-task-store; produces tasks.
   * @returns readonly BackgroundTask[] produced by the described calculation or render.
   */
  getSnapshot(): readonly BackgroundTask[] {
    return tasks;
  },

  /** Publishes one task status while bounding retained finished tasks; active tasks remain available and job inputs are never stored here.
   * @param task Typed task input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Assignments: tasks.
   */
  update(task: BackgroundTask): void {
    const others = tasks.filter(
      /** Runs the tasks.filter; produces candidate.id !== task.id. Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => candidate.id !== task.id,
    );
    const active = others.filter(
      /** Runs the others.filter; produces candidate.status === "queued" || candidate.status === "running". Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => candidate.status === "queued" || candidate.status === "running",
    );
    const finished = others
      .filter(
        /** Runs the others.filter; produces candidate.status !== "queued" && candidate.status !== "running". Inputs: candidate. Returns: boolean. */ (
          candidate,
        ) => candidate.status !== "queued" && candidate.status !== "running",
      )
      .slice(-2);
    tasks = [...finished, ...active, task];
    listeners.forEach(
      /** Runs the listeners.forEach; produces listener(). Inputs: listener. Returns: void; effect only. */ (
        listener,
      ) => listener(),
    );
  },

  /** Removes a completed task notice without cancelling an active operation.
   * @param id Typed id input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !task || task.status === "queued" || task.status === "running". Assignments: tasks.
   */
  dismiss(id: string): void {
    const task = tasks.find(
      /** Runs the tasks.find; produces candidate.id === id. Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => candidate.id === id,
    );
    if (!task || task.status === "queued" || task.status === "running") return;
    tasks = tasks.filter(
      /** Runs the tasks.filter; produces candidate.id !== id. Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => candidate.id !== id,
    );
    listeners.forEach(
      /** Runs the listeners.forEach; produces listener(). Inputs: listener. Returns: void; effect only. */ (
        listener,
      ) => listener(),
    );
  },
};
