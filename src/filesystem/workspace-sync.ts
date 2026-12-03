import { isWorkspacePathIgnored, type WorkspaceIgnoreRule } from "core/Workspace/Workspace.ignore";
import type { DirectoryHandleWithValues, WorkspaceSyncOptions } from "filesystem/workspace-sync.d";

export class WorkspaceSyncController<TRootHandle, TTree> {
  private session: { abort: AbortController; timer?: number } | null = null;

  /** Cancels the previous session, obtains an initial fingerprint and owns a periodic non-overlapping check. Only successfully applied changes advance the baseline; failures remain retryable.
   * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on current(). Awaited work: tick(). Assignments: this.session, session.timer.
   */
  public async start(options: WorkspaceSyncOptions<TRootHandle, TTree>): Promise<void> {
    this.stop();
    const session = { abort: new AbortController(), timer: undefined as number | undefined };
    this.session = session;
    const signal = session.abort.signal;

    /** Implements current within filesystem/workspace-sync; produces this.session === session && !signal.aborted.
     * @returns boolean produced by the described calculation or render.
     */
    const current = (): boolean => this.session === session && !signal.aborted;
    let lastFingerprint: string | null = null;
    let syncing = false;

    /** Skips stale or overlapping checks, compares disk fingerprints and scans only changed structure. Publishes a complete tree before advancing the baseline; failures keep the old baseline for retry.
     * @returns Promise of void; rejection follows the stated failure/guard contract.
     * @remarks Branches on !current() || syncing; !current(); lastFingerprint === null. Awaited work: options.fingerprint(options.rootHandle, signal); options.scan(signal); options.onChange(tree, signal). Assignments: syncing, lastFingerprint.
     */
    const tick = async (): Promise<void> => {
      if (!current() || syncing) return;
      syncing = true;
      try {
        const next = await options.fingerprint(options.rootHandle, signal);
        if (!current()) return;
        if (lastFingerprint === null) {
          lastFingerprint = next;
          options.onStatus?.("watching");
          return;
        }
        if (next === lastFingerprint || !options.getTree()) return;
        options.onStatus?.("syncing");
        const tree = await options.scan(signal);
        if (!current()) return;
        await options.onChange(tree, signal);
        if (!current()) return;
        lastFingerprint = next;
        options.onStatus?.("watching");
      } catch (reason) {
        if (current()) {
          options.onStatus?.("error");
          options.onError?.(reason);
        }
      } finally {
        syncing = false;
      }
    };
    options.onStatus?.("watching");
    await tick();
    if (current())
      session.timer = window.setInterval(
        /** Runs the window.setInterval callback; delegates to tick. No arguments. Returns: void; effect only. */ () => {
          void tick();
        },
        Math.max(1000, options.intervalMs ?? 2500),
      );
  }

  /** Invalidates the current polling session, aborts its awaited operations and clears its timer so late completion cannot restart it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on session?.timer !== undefined. Assignments: this.session.
   */
  public stop(): void {
    const session = this.session;
    this.session = null;
    session?.abort.abort();
    if (session?.timer !== undefined) window.clearInterval(session.timer);
  }

  /** Reports whether this controller currently owns a polling session, including an initial or retrying check.
   * @returns boolean produced by the described calculation or render.
   */
  public isRunning(): boolean {
    return this.session !== null;
  }
}

/** Builds an ignore-aware path/kind/size/last-modified fingerprint with cancellable serial metadata reads. It detects structural and metadata changes, not byte-content equality.
 * @param rootDirectory Typed rootDirectory input.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns Promise of string; rejection follows the stated failure/guard contract.
 * @remarks Awaited work: walk(rootDirectory, "").
 */
export async function fingerprintDirectoryStructure(
  rootDirectory: FileSystemDirectoryHandle,
  options: { ignoreRules?: readonly WorkspaceIgnoreRule[]; signal?: AbortSignal } = {},
): Promise<string> {
  /** Implements walk within filesystem/workspace-sync; produces result.
   * @param directory Typed directory input.
   * @param prefix Typed prefix input.
   * @returns Promise of string[]; rejection follows the stated failure/guard contract.
   * @remarks Branches on entry.name === "project_versions" || isWorkspacePathIgnored(path, entry.kind === "directo…; entry.kind === "directory". Awaited work: walk(entry, path); entry.getFile().
   */
  async function walk(directory: FileSystemDirectoryHandle, prefix: string): Promise<string[]> {
    options.signal?.throwIfAborted();
    const entries: Array<FileSystemFileHandle | FileSystemDirectoryHandle> = [];
    for await (const entry of (directory as DirectoryHandleWithValues).values()) {
      options.signal?.throwIfAborted();
      entries.push(entry);
    }
    entries.sort(
      /** Runs the entries.sort; produces left.name.localeCompare(right.name). Inputs: left, right. Returns: number. */ (
        left,
        right,
      ) => left.name.localeCompare(right.name),
    );
    const result: string[] = [];
    for (const entry of entries) {
      options.signal?.throwIfAborted();
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (
        entry.name === "project_versions" ||
        isWorkspacePathIgnored(path, entry.kind === "directory", options.ignoreRules ?? [])
      )
        continue;
      if (entry.kind === "directory")
        result.push(`directory:${path}`, ...(await walk(entry, path)));
      else {
        const file = await entry.getFile();
        options.signal?.throwIfAborted();
        result.push(`file:${path}:${file.size}:${file.lastModified}`);
      }
    }
    return result;
  }
  return (await walk(rootDirectory, "")).join("\n");
}

/** Constructs an independent polling controller whose sessions own their timer, baseline and abort signal.
 * @returns WorkspaceSyncController<TRootHandle, TTree> produced by the described calculation or render.
 */
export function createWorkspaceSyncController<TRootHandle, TTree>(): WorkspaceSyncController<
  TRootHandle,
  TTree
> {
  return new WorkspaceSyncController<TRootHandle, TTree>();
}

export type { WorkspaceSyncOptions, WorkspaceSyncStatus } from "filesystem/workspace-sync.d";
