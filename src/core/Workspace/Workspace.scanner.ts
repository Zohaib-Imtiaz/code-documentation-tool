import {
  resolveWorkspaceContentTags,
  resolveWorkspaceLayer,
} from "core/Workspace/Workspace.configuration";
import { isWorkspacePathIgnored } from "core/Workspace/Workspace.ignore";
import type {
  IterableDirectoryHandle,
  WorkspaceScanJob,
  WorkspaceScannerOptions,
} from "core/Workspace/Workspace.scanner.d";
import type { DirectoryNode } from "state/application-store";

const directoryConcurrency = 8;

/** Enumerates the authorized directory in bounded batches, applies ignore/tag rules and publishes only a complete tree; abort or partial scan failures reject.
 * @param rootDirectory Typed rootDirectory input.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns Promise of DirectoryNode; rejection follows the stated failure/guard contract.
 * @remarks Branches on result.status === "rejected". Awaited work: Promise.allSettled(jobs.slice(offset, offset + directoryConcurrency).map(async (job): Pro…. Assignments: offset, jobs.
 * @throws result.reason
 */
export async function scanWorkspaceDirectory(
  rootDirectory: FileSystemDirectoryHandle,
  options: WorkspaceScannerOptions,
): Promise<DirectoryNode> {
  options.signal?.throwIfAborted();
  const root: DirectoryNode = {
    name: rootDirectory.name,
    type: "folder",
    path: rootDirectory.name,
    description: `Scanned workspace directory structure for ${rootDirectory.name}.`,
    purpose: "Main project workspace repository.",
    layer: "",
    contentTags: [],
    children: [],
  };
  // Enumeration finishes before child jobs start, so recursive promises never
  // hold a disk-read slot while waiting for their descendants.
  let jobs: WorkspaceScanJob[] = [{ directory: rootDirectory, node: root, relativePath: "" }];
  while (jobs.length) {
    const nextLevel: WorkspaceScanJob[] = [];
    for (let offset = 0; offset < jobs.length; offset += directoryConcurrency) {
      options.signal?.throwIfAborted();
      const results = await Promise.allSettled(
        jobs.slice(offset, offset + directoryConcurrency).map(
          /** Runs the jobs.slice(offset, offset + directoryConcurrency).map; produces pending. Inputs: job. Returns: Promise<WorkspaceScanJob[]>. Guards: entry.name === "project_versions"; isWorkspacePathIgnored(relativePath, folder, options.ignoreRules); entry.kind === "directory". Updates: job.node.children, job.node.description. */ async (
            job,
          ): Promise<WorkspaceScanJob[]> => {
            try {
              const entries: Array<FileSystemFileHandle | FileSystemDirectoryHandle> = [];
              for await (const entry of (job.directory as IterableDirectoryHandle).values()) {
                options.signal?.throwIfAborted();
                entries.push(entry);
              }
              entries.sort(
                /** Runs the entries.sort; produces left.name.localeCompare(right.name). Inputs: left, right. Returns: number. */ (
                  left,
                  right,
                ) => left.name.localeCompare(right.name),
              );
              const children: DirectoryNode[] = [],
                pending: WorkspaceScanJob[] = [];
              for (const entry of entries) {
                options.signal?.throwIfAborted();
                if (entry.name === "project_versions") continue;
                const relativePath = job.relativePath
                  ? `${job.relativePath}/${entry.name}`
                  : entry.name;
                const folder = entry.kind === "directory";
                if (isWorkspacePathIgnored(relativePath, folder, options.ignoreRules)) continue;
                const path = `${job.node.path}/${entry.name}`;
                const node: DirectoryNode = {
                  name: entry.name,
                  type: folder ? "folder" : "file",
                  path,
                  description: folder
                    ? ""
                    : `Source file (${entry.name.split(".").pop() || "file"}).`,
                  purpose: folder
                    ? `System target directory for ${entry.name}.`
                    : `Module asset for ${entry.name}.`,
                  layer: resolveWorkspaceLayer(
                    options.configuration,
                    entry.name,
                    folder ? "folder" : "file",
                    path,
                    job.node.layer ?? "",
                  ),
                  contentTags: resolveWorkspaceContentTags(options.configuration, entry.name, path),
                  ...(folder ? { children: [] } : {}),
                };
                children.push(node);
                if (entry.kind === "directory")
                  pending.push({ directory: entry, node, relativePath });
              }
              job.node.children = children;
              if (job.node !== root)
                job.node.description = `Directory containing ${children.length} items.`;
              return pending;
            } catch (reason) {
              if (!options.signal?.aborted)
                options.onWarning?.(
                  `Could not read workspace directory '${job.node.path}'.`,
                  reason,
                );
              throw reason;
            }
          },
        ),
      );
      // Drain the bounded batch on failure. A partial tree is never published,
      // and its disk reads cannot outlive the rejected scan operation.
      for (const result of results) {
        if (result.status === "rejected") throw result.reason;
        for (const job of result.value) nextLevel.push(job);
      }
      options.signal?.throwIfAborted();
    }
    jobs = nextLevel;
  }
  return root;
}

export type { WorkspaceScannerOptions } from "core/Workspace/Workspace.scanner.d";
