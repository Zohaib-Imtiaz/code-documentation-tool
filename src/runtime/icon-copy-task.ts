import { getConnectionRevision } from "filesystem/browser-filesystem";
import { closeCustomIconManager, openCustomIconManager } from "runtime/custom-icon-dialog-runtime";
import { activateCustomIconPack, saveCustomIconPack } from "runtime/custom-icon-runtime";
import type { SaveCustomIconPackInput } from "runtime/custom-icon-runtime.d";
import type { IconCopyTaskDependencies } from "runtime/icon-copy-task.d";
import { applicationStore } from "state/application-store";
import { IconCopyStore, iconCopyTaskStore } from "state/icon-copy-store";
import type { IconCopyTaskState } from "state/icon-copy-store.d";

/** Owns copying across minimization, then retains a ready pack for a separate explicit activation decision. */
export class IconCopyTaskController {
  private pending: Promise<void> | null = null;
  private controller: AbortController | null = null;
  private retryInput: SaveCustomIconPackInput | null = null;
  private unsubscribeContext: (() => void) | null = null;
  private revision = 0;
  private nextId = 0;

  /** Injects independent copying/activation and view commands without importing React.
   * @param dependencies Filesystem actions, workspace/owner readers and view commands.
   * @param store External task presentation store.
   * @returns An idle controller; construction performs no IO.
   */
  public constructor(
    private readonly dependencies: IconCopyTaskDependencies,
    private readonly store: IconCopyStore,
  ) {}

  /** Starts one copy and retains inputs for retry; a ready pack requires a decision before starting another task.
   * @param input Mapping file, optional asset directory and nickname.
   * @returns Copy completion promise; errors are presented in task state.
   */
  public start(input: SaveCustomIconPackInput): Promise<void> {
    if (this.pending) return this.pending;
    if (
      ["ready", "activating", "activation-error"].includes(this.store.getSnapshot()?.status ?? "")
    )
      return Promise.resolve();
    this.releaseContext();
    this.retryInput = input;
    this.revision = this.dependencies.getRevision();
    const id = ++this.nextId,
      controller = new AbortController();
    this.controller = controller;
    this.store.publish({
      id,
      label: input.nickname.trim() || input.mappingFile.name,
      status: "running",
      progress: { phase: "preparing" },
      minimized: this.store.getSnapshot()?.minimized ?? false,
      cancelRequested: false,
      message: "",
    });
    this.unsubscribeContext =
      this.dependencies.subscribeContext?.(
        /** Aborts old-workspace IO and discards a stale readiness decision; ordinary edits do not cancel work. Returns: void. */ () => {
          if (this.revision === this.dependencies.getRevision()) return;
          controller.abort();
          if (this.store.getSnapshot()?.status !== "running") this.dismissStale();
        },
      ) ?? null;
    return this.track(this.execute(input, id, this.revision, controller));
  }

  /** Minimizes a copying/error view without aborting the operation or dropping selected files.
   * @returns No value; only the copy dialog presentation closes.
   */
  public minimize(): void {
    const task = this.store.getSnapshot();
    if (!task || !["running", "error", "cancelled"].includes(task.status)) return;
    this.store.publish({ ...task, minimized: true });
    this.dependencies.closeDialog();
  }

  /** Restores the same copying/error view without starting another task.
   * @returns No value; stale workspace tasks cannot reopen a new workspace's dialog.
   */
  public restore(): void {
    const task = this.store.getSnapshot();
    if (
      !task ||
      !["running", "error", "cancelled"].includes(task.status) ||
      this.revision !== this.dependencies.getRevision()
    )
      return;
    this.store.publish({ ...task, minimized: false });
    this.dependencies.openDialog();
  }

  /** Cancels copying and waits for safe cleanup; explicit activation has its own guarded commit.
   * @returns No value; cancellation becomes terminal feedback after in-flight IO settles.
   */
  public cancel(): void {
    const task = this.store.getSnapshot();
    if (
      !task ||
      task.status !== "running" ||
      task.cancelRequested ||
      task.progress.phase === "activating"
    )
      return;
    this.store.publish({ ...task, cancelRequested: true });
    this.controller?.abort();
  }

  /** Retries failed/cancelled copying using its retained inputs and original workspace.
   * @returns Copy completion promise, or a resolved promise when retry is unavailable.
   */
  public retry(): Promise<void> {
    if (!this.retryInput || this.revision !== this.dependencies.getRevision())
      return Promise.resolve();
    return this.start(this.retryInput);
  }

  /** Activates a ready pack only in response to explicit confirmation, without recopying assets.
   * @returns Activation completion promise; errors retain the ready pack and offer activation retry.
   */
  public activate(): Promise<void> {
    if (this.pending) return this.pending;
    const task = this.store.getSnapshot();
    if (!task?.packId || !["ready", "activation-error"].includes(task.status))
      return Promise.resolve();
    if (this.revision !== this.dependencies.getRevision()) {
      this.dismissStale();
      return Promise.resolve();
    }
    return this.track(this.activateReady(task, task.packId));
  }

  /** Chooses Later or dismisses terminal feedback; a ready pack stays available in Manage Custom Icons.
   * @returns No value; running copying/activation cannot be dismissed accidentally.
   */
  public dismiss(): void {
    if (["running", "activating"].includes(this.store.getSnapshot()?.status ?? "")) return;
    this.dismissStale();
  }

  /** Registers one operation and releases its lock only when that operation settles.
   * @param operation Guarded copy or activation promise, with errors converted into task feedback.
   * @returns The same promise, allowing duplicate clicks to share completion.
   */
  private track(operation: Promise<void>): Promise<void> {
    this.pending = operation;
    void operation.finally(
      /** Releases the matching operation lock while retaining ready/error state. Returns: void. */ () => {
        if (this.pending === operation) {
          this.pending = null;
          this.controller = null;
        }
      },
    );
    return operation;
  }

  /** Saves a complete pack without applying it; only valid completion publishes the activation decision.
   * @param input Captured mapping and assets.
   * @param id Identity used to reject stale progress.
   * @param revision Captured workspace generation.
   * @param controller Cancellation controller independent of dialog lifetime.
   * @returns Completion promise; failures/cancellation retain retryable feedback.
   */
  private async execute(
    input: SaveCustomIconPackInput,
    id: number,
    revision: number,
    controller: AbortController,
  ): Promise<void> {
    try {
      const packId = await this.dependencies.copy({
        ...input,
        signal: controller.signal,
        /** Publishes measured progress for the current operation even while minimized. Inputs: progress. Returns: void. */
        onProgress: (progress) => {
          const task = this.store.getSnapshot();
          if (revision !== this.dependencies.getRevision()) {
            controller.abort();
            return;
          }
          if (task?.id === id && task.status === "running" && !controller.signal.aborted) {
            this.store.publish({ ...task, progress });
            input.onProgress?.(progress);
          }
        },
        /** Copying never changes applied preferences; confirmation starts separate activation. Returns: false. */
        shouldActivate: () => false,
      });
      if (revision !== this.dependencies.getRevision()) {
        this.dismissStale();
        return;
      }
      controller.signal.throwIfAborted();
      const task = this.store.getSnapshot();
      if (task?.id !== id) return;
      this.retryInput = null;
      this.dependencies.closeDialog();
      this.store.publish({
        ...task,
        status: "ready",
        packId,
        minimized: false,
        cancelRequested: false,
        message: "",
      });
    } catch (reason) {
      const task = this.store.getSnapshot();
      if (task?.id !== id) return;
      if (revision !== this.dependencies.getRevision()) {
        this.dismissStale();
        return;
      }
      const cancelled = reason instanceof DOMException && reason.name === "AbortError";
      this.store.publish({
        ...task,
        status: cancelled ? "cancelled" : "error",
        cancelRequested: false,
        message: cancelled
          ? "Icon copying cancelled."
          : reason instanceof Error
            ? reason.message
            : String(reason),
      });
      this.releaseContext();
    }
  }

  /** Applies the confirmed pack to the current user, protecting later choices and workspace replacement.
   * @param task Ready snapshot with a saved pack identifier.
   * @param packId Validated saved-pack identifier from the ready task.
   * @returns Completion promise; failure retains the copied pack without another transfer.
   */
  private async activateReady(task: IconCopyTaskState, packId: string): Promise<void> {
    const owner = this.dependencies.getOwner();
    this.store.publish({
      ...task,
      status: "activating",
      message: "",
      progress: { phase: "activating" },
    });
    try {
      await this.dependencies.activate(packId);
      if (this.store.getSnapshot()?.id === task.id) this.dismissStale();
    } catch (reason) {
      if (this.store.getSnapshot()?.id !== task.id) return;
      if (
        this.revision !== this.dependencies.getRevision() ||
        owner.userId !== this.dependencies.getOwner().userId
      ) {
        this.dismissStale();
        return;
      }
      this.store.publish({
        ...task,
        status: "activation-error",
        message: reason instanceof Error ? reason.message : String(reason),
      });
    }
  }

  /** Releases the captured binding observer once, after dismissal, failure or activation.
   * @returns No value.
   */
  private releaseContext(): void {
    this.unsubscribeContext?.();
    this.unsubscribeContext = null;
  }

  /** Clears stale/finished presentation and file references without deleting a successfully copied pack.
   * @returns No value; no replacement-workspace dialog is closed.
   */
  private dismissStale(): void {
    this.retryInput = null;
    this.releaseContext();
    this.store.publish(null);
  }
}

export const iconCopyTask = new IconCopyTaskController(
  {
    copy: saveCustomIconPack,
    /** Explicit confirmation activates within the current choice/user guard while preserving theme edits. Inputs: packId. Returns: activation promise. */
    activate: (packId) => activateCustomIconPack(packId, { source: "copy" }),
    getRevision: getConnectionRevision,
    closeDialog: closeCustomIconManager,
    openDialog: openCustomIconManager,
    subscribeContext: applicationStore.subscribe,
    /** Reads the user/icon identity for explicit activation ownership. Returns: current owner and choice. */
    getOwner: () => {
      const settings = applicationStore.getSnapshot().user.settings;
      return {
        userId: settings.userId,
        iconTheme: settings.iconTheme,
        packId: settings.customIconPackId,
      };
    },
  },
  iconCopyTaskStore,
);
