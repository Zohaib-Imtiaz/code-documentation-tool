import type {
  CopyDirectoryOptions,
  DirectoryCopyProgress,
  DirectoryCopyTotals,
  DirectoryHandleWithValues,
  MutableDirectoryCopyState,
  PermissionedDirectoryHandle,
} from "filesystem/browser-filesystem.d";
let connectedRootDirectory: FileSystemDirectoryHandle | null = null;
let connectedVersionsDirectory: FileSystemDirectoryHandle | null = null;
let connectionRevision = 0;
const connectionListeners = new Set<() => void>();

/** Registers a connection-generation listener and returns an unsubscribe function; registration does not replay the current connection.
 * @param listener Subscriber to notify after a relevant snapshot or connection change.
 * @returns () => void produced by the described calculation or render.
 */
export function subscribeConnectionChanges(listener: () => void): () => void {
  connectionListeners.add(listener);
  return /** Runs the returned cleanup/subscription callback; produces connectionListeners.delete(listener). No arguments. Returns: boolean. */ () =>
    connectionListeners.delete(listener);
}

/** Advances the binding generation and synchronously notifies listeners, invalidating scans, worker results and operations captured against the previous disk.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Assignments: connectionRevision.
 */
function changedConnection(): void {
  connectionRevision += 1;
  connectionListeners.forEach(
    /** Runs the connectionListeners.forEach; produces listener(). Inputs: listener. Returns: void; effect only. */ (
      listener,
    ) => listener(),
  );
}

/** Reads the monotonic workspace binding revision used to reject stale asynchronous work.
 * @returns number produced by the described calculation or render.
 */
export function getConnectionRevision(): number {
  return connectionRevision;
}

/** Recognizes a native NotFoundError without treating permission, malformed data or storage failures as an absent file.
 * @param reason Typed reason input.
 * @returns boolean produced by the described calculation or render.
 */
export function isMissingFile(reason: unknown): boolean {
  return reason instanceof DOMException && reason.name === "NotFoundError";
}

/** Normalizes a relative workspace path and rejects absolute paths, NUL bytes and parent traversal before accessing disk.
 * @param path Root-relative node or asset path used by this operation.
 * @returns string[] produced by the described calculation or render.
 * @remarks Branches on /^(?:\/|[a-z]:)/i.test(normalized) || normalized.includes("\0"); parts.includes("..").
 * @throws new Error("A relative workspace path is required."); new Error("Workspace paths cannot traverse parent directories.")
 */
function pathParts(path: string): string[] {
  const normalized = path.replaceAll("\\", "/");
  if (/^(?:\/|[a-z]:)/i.test(normalized) || normalized.includes("\0"))
    throw new Error("A relative workspace path is required.");
  const parts = normalized
    .split("/")
    .filter(
      /** Runs the normalized.split("/").filter; produces part && part !== ".". Inputs: part. Returns: boolean | "". */ (
        part,
      ) => part && part !== ".",
    );
  if (parts.includes("..")) throw new Error("Workspace paths cannot traverse parent directories.");
  return parts;
}

/** Reports whether the current window exposes the directory picker; this capability check does not grant filesystem permission.
 * @returns boolean produced by the described calculation or render.
 */
export function supportsDirectoryAccess(): boolean {
  return (
    typeof window !== "undefined" &&
    "showDirectoryPicker" in window &&
    typeof window.showDirectoryPicker === "function"
  );
}

/** Opens the native directory picker from the caller’s user gesture; unsupported capabilities and cancelled or denied pickers reject.
 * @param mode Typed mode input; defaults to "readwrite".
 * @returns Promise of FileSystemDirectoryHandle; rejection follows the stated failure/guard contract.
 * @remarks Branches on !supportsDirectoryAccess().
 * @throws new Error("Your browser does not support local directory access.")
 */
export async function pickDirectory(
  mode: "read" | "readwrite" = "readwrite",
): Promise<FileSystemDirectoryHandle> {
  if (!supportsDirectoryAccess())
    throw new Error("Your browser does not support local directory access.");
  const pickerWindow = window as unknown as Window & {
    showDirectoryPicker(options: {
      mode: "read" | "readwrite";
    }): Promise<FileSystemDirectoryHandle>;
  };
  return pickerWindow.showDirectoryPicker({ mode });
}

/** Checks existing directory permission before requesting read or read/write access; resolves false when the user denies access.
 * @param directoryHandle Typed directoryHandle input.
 * @param mode Typed mode input; defaults to "readwrite".
 * @returns Promise of boolean; rejection follows the stated failure/guard contract.
 * @remarks Branches on (await permissioned.queryPermission(options)) === "granted". Awaited work: permissioned.queryPermission(options); permissioned.requestPermission(options).
 */
export async function ensurePermission(
  directoryHandle: FileSystemDirectoryHandle,
  mode: "read" | "readwrite" = "readwrite",
): Promise<boolean> {
  const permissioned = directoryHandle as PermissionedDirectoryHandle;
  const options = { mode };
  if ((await permissioned.queryPermission(options)) === "granted") return true;
  return (await permissioned.requestPermission(options)) === "granted";
}

/** Walks relative directory segments beneath the supplied handle using the requested creation policy.
 * @param directoryHandle Typed directoryHandle input.
 * @param path Root-relative node or asset path used by this operation.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns Promise of FileSystemDirectoryHandle; rejection follows the stated failure/guard contract.
 * @remarks Awaited work: current.getDirectoryHandle(part, options). Assignments: current.
 */
export async function getDirectory(
  directoryHandle: FileSystemDirectoryHandle,
  path: string,
  options: FileSystemGetDirectoryOptions = {},
): Promise<FileSystemDirectoryHandle> {
  const parts = pathParts(path);
  let current = directoryHandle;
  for (const part of parts) current = await current.getDirectoryHandle(part, options);
  return current;
}

/** Resolves a relative file beneath the supplied directory and returns its current browser File snapshot.
 * @param directoryHandle Typed directoryHandle input.
 * @param path Root-relative node or asset path used by this operation.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns Promise of File; rejection follows the stated failure/guard contract.
 * @remarks Branches on !fileName. Awaited work: getDirectory(directoryHandle, parts.join("/"), options); parent.getFileHandle(fileName, options).
 * @throws new Error("A file path is required.")
 */
export async function getFile(
  directoryHandle: FileSystemDirectoryHandle,
  path: string,
  options: FileSystemGetFileOptions = {},
): Promise<File> {
  const parts = pathParts(path);
  const fileName = parts.pop();
  if (!fileName) throw new Error("A file path is required.");
  const parent = parts.length
    ? await getDirectory(directoryHandle, parts.join("/"), options)
    : directoryHandle;
  return (await parent.getFileHandle(fileName, options)).getFile();
}

/** Reads a relative workspace file as text; native access failures propagate for the caller to report or distinguish from absence.
 * @param directoryHandle Typed directoryHandle input.
 * @param path Root-relative node or asset path used by this operation.
 * @returns Promise of string; rejection follows the stated failure/guard contract.
 * @remarks Awaited work: getFile(directoryHandle, path).
 */
export async function readTextFile(
  directoryHandle: FileSystemDirectoryHandle,
  path: string,
): Promise<string> {
  return (await getFile(directoryHandle, path)).text();
}

/** Writes and closes a staged text stream; on write or close failure it aborts the stream and rethrows the original error.
 * @param directoryHandle Typed directoryHandle input.
 * @param path Root-relative node or asset path used by this operation.
 * @param text Typed text input.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on !fileName. Awaited work: getDirectory(directoryHandle, parts.join("/"), { create: true }); (await parent.getFileHandle(fileName, { create: true })).createWritable(); parent.getFileHandle(fileName, { create: true }); writable.write(text).
 * @throws new Error("A file path is required."); reason
 */
export async function writeTextFile(
  directoryHandle: FileSystemDirectoryHandle,
  path: string,
  text: string,
): Promise<void> {
  const parts = pathParts(path);
  const fileName = parts.pop();
  if (!fileName) throw new Error("A file path is required.");
  const parent = parts.length
    ? await getDirectory(directoryHandle, parts.join("/"), { create: true })
    : directoryHandle;
  const writable = await (await parent.getFileHandle(fileName, { create: true })).createWritable();
  try {
    await writable.write(text);
    await writable.close();
  } catch (reason) {
    await writable
      .abort()
      .catch(
        /** Runs the promise catch continuation; produces undefined. No arguments. Returns: undefined. */ () =>
          undefined,
      );
    throw reason;
  }
}

/** Counts assets unless totals were supplied, then copies directory contents with actual byte/file progress and cooperative cancellation.
 * @param sourceDirectory Typed sourceDirectory input.
 * @param targetDirectory Typed targetDirectory input.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns Promise of DirectoryCopyProgress; rejection follows the stated failure/guard contract.
 * @remarks Awaited work: countDirectory(sourceDirectory, options.signal); copyDirectoryEntries(sourceDirectory, targetDirectory, options, state, "").
 */
export async function copyDirectory(
  sourceDirectory: FileSystemDirectoryHandle,
  targetDirectory: FileSystemDirectoryHandle,
  options: CopyDirectoryOptions = {},
): Promise<DirectoryCopyProgress> {
  throwIfCopyAborted(options.signal);
  const totals = options.totals ?? (await countDirectory(sourceDirectory, options.signal));
  const state: MutableDirectoryCopyState = {
    filesCopied: 0,
    directoriesCopied: 0,
    bytesCopied: 0,
    currentPath: "",
    ...totals,
  };
  options.onProgress?.({ ...state });
  await copyDirectoryEntries(sourceDirectory, targetDirectory, options, state, "");
  throwIfCopyAborted(options.signal);
  return { ...state };
}

/** Copies each nested asset through bounded chunks and updates cumulative counts only as copying advances; failed streams are aborted.
 * @param sourceDirectory Typed sourceDirectory input.
 * @param targetDirectory Typed targetDirectory input.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @param state Typed state input.
 * @param parentPath Typed parentPath input.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on entry.kind === "directory"; file.size === 0; offset + chunkSize < file.size. Awaited work: targetDirectory.getDirectoryHandle(entry.name, { create: true }); copyDirectoryEntries(entry, target, options, state, currentPath); entry.getFile(); (await targetDirectory.getFileHandle(entry.name, { create: true })).createWritable(). Assignments: state.directoriesCopied, state.currentPath, offset, state.bytesCopied, state.filesCopied.
 * @throws reason
 */
async function copyDirectoryEntries(
  sourceDirectory: FileSystemDirectoryHandle,
  targetDirectory: FileSystemDirectoryHandle,
  options: CopyDirectoryOptions,
  state: MutableDirectoryCopyState,
  parentPath: string,
): Promise<void> {
  for await (const entry of (sourceDirectory as DirectoryHandleWithValues).values()) {
    throwIfCopyAborted(options.signal);
    const currentPath = parentPath ? `${parentPath}/${entry.name}` : entry.name;
    if (entry.kind === "directory") {
      const target = await targetDirectory.getDirectoryHandle(entry.name, { create: true });
      state.directoriesCopied += 1;
      state.currentPath = currentPath;
      options.onProgress?.({ ...state });
      await copyDirectoryEntries(entry, target, options, state, currentPath);
    } else {
      const file = await entry.getFile();
      throwIfCopyAborted(options.signal);
      const writable = await (
        await targetDirectory.getFileHandle(entry.name, { create: true })
      ).createWritable();
      try {
        if (file.size === 0) {
          await writable.write(file);
        } else {
          const chunkSize = 1024 * 1024;
          for (let offset = 0; offset < file.size; offset += chunkSize) {
            throwIfCopyAborted(options.signal);
            const chunk = file.slice(offset, Math.min(file.size, offset + chunkSize));
            await writable.write(chunk);
            state.bytesCopied += chunk.size;
            state.currentPath = currentPath;
            if (offset + chunkSize < file.size) options.onProgress?.({ ...state });
          }
        }
        throwIfCopyAborted(options.signal);
        await writable.close();
      } catch (reason) {
        await writable
          .abort()
          .catch(
            /** Runs the promise catch continuation; produces undefined. No arguments. Returns: undefined. */ () =>
              undefined,
          );
        throw reason;
      }
      state.filesCopied += 1;
      state.currentPath = currentPath;
      options.onProgress?.({ ...state });
    }
  }
}

/** Enumerates nested directories and file metadata to compute exact asset-copy totals before transfer.
 * @param directoryHandle Typed directoryHandle input.
 * @param signal Optional cancellation signal; cancelled work must not publish a partial or stale result.
 * @returns Promise of DirectoryCopyTotals; rejection follows the stated failure/guard contract.
 * @remarks Branches on entry.kind === "directory". Awaited work: countDirectory(entry, signal); entry.getFile(). Assignments: count.totalDirectories, count.totalFiles, count.totalBytes.
 */
export async function countDirectory(
  directoryHandle: FileSystemDirectoryHandle,
  signal?: AbortSignal,
): Promise<DirectoryCopyTotals> {
  throwIfCopyAborted(signal);
  const count: DirectoryCopyTotals = { totalFiles: 0, totalDirectories: 0, totalBytes: 0 };
  for await (const entry of (directoryHandle as DirectoryHandleWithValues).values()) {
    throwIfCopyAborted(signal);
    if (entry.kind === "directory") {
      count.totalDirectories += 1;
      const nested = await countDirectory(entry, signal);
      count.totalFiles += nested.totalFiles;
      count.totalDirectories += nested.totalDirectories;
      count.totalBytes += nested.totalBytes;
    } else {
      const file = await entry.getFile();
      count.totalFiles += 1;
      count.totalBytes += file.size;
    }
  }
  return count;
}

/** Stops asset copying immediately when its AbortSignal is cancelled, using AbortError to distinguish cancellation from failure.
 * @param signal Optional cancellation signal; cancelled work must not publish a partial or stale result.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on signal?.aborted.
 * @throws new DOMException("Operation cancelled", "AbortError")
 */
function throwIfCopyAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException("Operation cancelled", "AbortError");
}

/** Rebinds the root directory and invalidates all operations that captured the previous connection revision.
 * @param handle Typed handle input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Assignments: connectedRootDirectory.
 */
export function setConnectedRootDirectory(handle: FileSystemDirectoryHandle | null): void {
  connectedRootDirectory = handle;
  changedConnection();
}

/** Returns the currently authorized root directory handle, or null when the application is unbound.
 * @returns FileSystemDirectoryHandle | null produced by the described calculation or render.
 */
export function getConnectedRootDirectory(): FileSystemDirectoryHandle | null {
  return connectedRootDirectory;
}

/** Rebinds the versions directory and invalidates pending operations through the shared connection generation.
 * @param handle Typed handle input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Assignments: connectedVersionsDirectory.
 */
export function setConnectedVersionsDirectory(handle: FileSystemDirectoryHandle | null): void {
  connectedVersionsDirectory = handle;
  changedConnection();
}

/** Returns the current project_versions handle, or null when no workspace disk is connected.
 * @returns FileSystemDirectoryHandle | null produced by the described calculation or render.
 */
export function getConnectedVersionsDirectory(): FileSystemDirectoryHandle | null {
  return connectedVersionsDirectory;
}

/** Detaches both disk handles and notifies connection listeners so watchers and background jobs cannot commit into another workspace.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Assignments: connectedRootDirectory, connectedVersionsDirectory.
 */
export function clearConnectedDirectories(): void {
  connectedRootDirectory = null;
  connectedVersionsDirectory = null;
  changedConnection();
}

export type {
  CopyDirectoryOptions,
  DirectoryCopyProgress,
  DirectoryCopyTotals,
} from "filesystem/browser-filesystem.d";
