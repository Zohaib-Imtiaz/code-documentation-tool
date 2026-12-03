import type { IconCopyTaskState } from "state/icon-copy-store.d";

/** Owns task presentation independently of any dialog mount; files, handles and cancellation controllers stay in the runtime. */
export class IconCopyStore {
  private current: IconCopyTaskState | null = null;
  private readonly listeners = new Set<() => void>();

  /** Reads the stable immutable task snapshot for external-store subscriptions.
   * @returns The active/failed task, or null when no task is visible.
   */
  public getSnapshot = (): IconCopyTaskState | null => this.current;

  /** Subscribes one UI listener without starting or cancelling work.
   * @param listener Callback invoked after a new snapshot is published.
   * @returns Unsubscription callback.
   */
  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return /** Removes only this subscription; dialog disposal does not abort the task. Returns: void. */ () => {
      this.listeners.delete(listener);
    };
  };

  /** Publishes one task snapshot and synchronously notifies its presentation subscribers.
   * @param next Task state or null after completion/dismissal.
   * @returns No value.
   */
  public publish(next: IconCopyTaskState | null): void {
    this.current = next;
    this.listeners.forEach(
      /** Notifies each subscriber of the newly committed snapshot. Inputs: listener. Returns: void. */ (
        listener,
      ) => listener(),
    );
  }
}

export const iconCopyTaskStore = new IconCopyStore();
