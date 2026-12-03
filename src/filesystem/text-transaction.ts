import {
  getDirectory,
  isMissingFile,
  readTextFile,
  writeTextFile,
} from "filesystem/browser-filesystem";
import type { TextFileWrite, TextTransactionOptions } from "filesystem/text-transaction.d";

/** Captures the existing bytes, writes files in order and commits the optional browser-storage action last. Failure restores old files and removes newly created files; incomplete recovery throws an explicit repair error. This is process-local recovery, not an OS-atomic multi-file transaction or multi-tab lock.
 * @param directory Typed directory input.
 * @param writes Typed writes input.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns Promise of void; rejection follows the stated failure/guard contract.
 * @remarks Branches on before.has(write.path); !isMissingFile(reason); previous !== null && previous !== undefined. Awaited work: readTextFile(directory, write.path); writeTextFile(directory, write.path, write.text); readTextFile(directory, path); writeTextFile(directory, path, previous).
 * @throws new Error("A transaction cannot write the same file twice."); reason; new Error(`Save failed and recovery was incomplete. Keep the current worktree; repair these files before retrying:\n${failures.join("\n")}`, { cause: reason })
 */
export async function writeTextTransaction(
  directory: FileSystemDirectoryHandle,
  writes: readonly TextFileWrite[],
  options: TextTransactionOptions = {},
): Promise<void> {
  const before = new Map<string, string | null>();
  const attempted: string[] = [];

  /** Implements check within filesystem/text-transaction; delegates to options.isCurrent.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on options.isCurrent && !options.isCurrent().
   * @throws new DOMException("Workspace changed or save superseded", "AbortError")
   */
  const check = (): void => {
    if (options.isCurrent && !options.isCurrent())
      throw new DOMException("Workspace changed or save superseded", "AbortError");
  };
  check();
  for (const write of writes) {
    if (before.has(write.path)) throw new Error("A transaction cannot write the same file twice.");
    try {
      before.set(write.path, await readTextFile(directory, write.path));
    } catch (reason) {
      if (!isMissingFile(reason)) throw reason;
      before.set(write.path, null);
    }
    check();
  }
  try {
    for (const write of writes) {
      check();
      attempted.push(write.path);
      await writeTextFile(directory, write.path, write.text);
      check();
    }
    options.commit?.();
  } catch (reason) {
    const failures: string[] = [];
    for (const path of attempted.reverse()) {
      try {
        const previous = before.get(path);
        if (previous !== null && previous !== undefined) {
          // Writable streams stage bytes. An unchanged failed commit needs no rewrite.
          if ((await readTextFile(directory, path)) !== previous)
            await writeTextFile(directory, path, previous);
        } else {
          const parts = path.replaceAll("\\", "/").split("/");
          const name = parts.pop();
          if (name)
            await (
              parts.length ? await getDirectory(directory, parts.join("/")) : directory
            ).removeEntry(name);
        }
      } catch (recovery) {
        if (!isMissingFile(recovery))
          failures.push(
            `${path}: ${recovery instanceof Error ? recovery.message : String(recovery)}`,
          );
      }
    }
    if (failures.length)
      throw new Error(
        `Save failed and recovery was incomplete. Keep the current worktree; repair these files before retrying:\n${failures.join("\n")}`,
        { cause: reason },
      );
    throw reason;
  }
}
