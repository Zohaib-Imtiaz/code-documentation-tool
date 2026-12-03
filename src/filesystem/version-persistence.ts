import {
  createVersionManifest,
  isVersionManifest,
  isVersionSnapshot,
  type VersionManifest,
  type VersionSnapshot,
} from "core/Versions/Versions";
import type { WorkspaceConfiguration } from "core/Workspace/Workspace";
import { MAX_WORKSPACE_JSON_BYTES } from "core/Workspace/Workspace.validation";
import { getConnectionRevision, getFile, isMissingFile } from "filesystem/browser-filesystem";
import { writeTextTransaction } from "filesystem/text-transaction";
import { processWorkspaceJson } from "runtime/workspace-processing-runtime";

/** Reads a bounded persisted JSON file, rejecting files above the configured size limit and malformed JSON.
 * @param directory Typed directory input.
 * @param path Root-relative node or asset path used by this operation.
 * @returns Promise of unknown; rejection follows the stated failure/guard contract.
 * @remarks Branches on file.size > MAX_WORKSPACE_JSON_BYTES. Awaited work: getFile(directory, path); file.text().
 * @throws new Error(`'${path}' exceeds the 32 MiB JSON limit.`)
 */
async function readJson(directory: FileSystemDirectoryHandle, path: string): Promise<unknown> {
  const file = await getFile(directory, path);
  if (file.size > MAX_WORKSPACE_JSON_BYTES)
    throw new Error(`'${path}' exceeds the 32 MiB JSON limit.`);
  return JSON.parse(await file.text()) as unknown;
}

/** Loads and validates the authoritative version index; only a genuinely missing manifest is treated as no saved history.
 * @param versionsDirectory Typed versionsDirectory input.
 * @returns Promise of VersionManifest | null; rejection follows the stated failure/guard contract.
 * @remarks Branches on !isVersionManifest(parsed); isMissingFile(reason). Awaited work: readJson(versionsDirectory, "manifest.json").
 * @throws reason
 */
async function readManifest(
  versionsDirectory: FileSystemDirectoryHandle,
): Promise<VersionManifest | null> {
  try {
    const parsed = await readJson(versionsDirectory, "manifest.json");
    if (!isVersionManifest(parsed))
      throw new Error("Invalid version manifest. Existing history was not overwritten.");
    return parsed;
  } catch (reason) {
    if (isMissingFile(reason)) return null;
    throw reason;
  }
}

/** Loads a bounded snapshot and validates it through the shared direct/worker pipeline against the captured connection revision.
 * @param versionsDirectory Typed versionsDirectory input.
 * @param versionLabel Typed versionLabel input.
 * @returns Promise of VersionSnapshot; rejection follows the stated failure/guard contract.
 * @remarks Branches on file.size > MAX_WORKSPACE_JSON_BYTES. Awaited work: getFile(versionsDirectory, `${versionLabel}.json`); file.text().
 * @throws new Error(`'${versionLabel}' exceeds the 32 MiB JSON limit.`)
 */
async function readVersion(
  versionsDirectory: FileSystemDirectoryHandle,
  versionLabel: string,
): Promise<VersionSnapshot> {
  const revision = getConnectionRevision();
  const file = await getFile(versionsDirectory, `${versionLabel}.json`);
  if (file.size > MAX_WORKSPACE_JSON_BYTES)
    throw new Error(`'${versionLabel}' exceeds the 32 MiB JSON limit.`);
  return processWorkspaceJson(
    "version",
    { text: await file.text(), label: versionLabel },
    file.size,
    {
      title: `Validate version ${versionLabel}`,
      revision: String(revision),
      /** Implements isCurrent within filesystem/version-persistence; produces getConnectionRevision() === revision. No arguments. Returns: boolean. */ isCurrent:
        () => getConnectionRevision() === revision,
    },
  );
}

/** Preserves the full authoritative history and rejects label collisions or unindexed snapshot files. Writes the snapshot, optional configuration and manifest as one recoverable transaction with the manifest last.
 * @param versionsDirectory Typed versionsDirectory input.
 * @param version Typed version input.
 * @param versions Typed versions input.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns Promise of VersionSnapshot; rejection follows the stated failure/guard contract.
 * @remarks Branches on !isVersionSnapshot(persisted); new TextEncoder().encode(snapshotJson).byteLength > MAX_WORKSPACE_JSON_BYTES; existing?.allVersions.some((entry) => entry.versionLabel === persisted.versionLabel). Awaited work: readManifest(versionsDirectory); getFile(versionsDirectory, path); writeTextTransaction(versionsDirectory, [ { path, text: snapshotJson }, ...(configuration….
 * @throws new Error("Cannot persist an invalid version snapshot."); new Error("Version snapshot exceeds the 32 MiB JSON limit."); new Error("This version already exists. Reload history before saving again.")
 */
export async function writeVersionToDisk(
  versionsDirectory: FileSystemDirectoryHandle,
  version: VersionSnapshot,
  versions: readonly VersionSnapshot[],
  configuration?: WorkspaceConfiguration,
): Promise<VersionSnapshot> {
  const revision = getConnectionRevision();
  const persisted = { ...structuredClone(version), persisted: true };
  if (!isVersionSnapshot(persisted)) throw new Error("Cannot persist an invalid version snapshot.");
  const snapshotJson = JSON.stringify(persisted, null, 2);
  if (new TextEncoder().encode(snapshotJson).byteLength > MAX_WORKSPACE_JSON_BYTES)
    throw new Error("Version snapshot exceeds the 32 MiB JSON limit.");
  const existing = await readManifest(versionsDirectory);
  if (
    existing?.allVersions.some(
      /** Runs the existing?.allVersions.some; produces entry.versionLabel === persisted.versionLabel. Inputs: entry. Returns: boolean. */ (
        entry,
      ) => entry.versionLabel === persisted.versionLabel,
    )
  )
    throw new Error("This version already exists. Reload history before saving again.");
  const entries = new Map(
    existing?.allVersions.map(
      /** Runs the existing?.allVersions.map; produces [entry.versionLabel, entry]. Inputs: entry. Returns: the projected value described above. */ (
        entry,
      ) => [entry.versionLabel, entry],
    ),
  );
  for (const entry of createVersionManifest(versions, persisted.versionLabel).allVersions)
    entries.set(entry.versionLabel, entry);
  const manifest: VersionManifest = {
    latestVersion: persisted.versionLabel,
    allVersions: [...entries.values()],
  };
  const path = `${persisted.versionLabel}.json`;
  try {
    await getFile(versionsDirectory, path);
    throw new Error(
      `Unindexed version '${persisted.versionLabel}' exists. Review that file before retrying; it was not overwritten.`,
    );
  } catch (reason) {
    if (!isMissingFile(reason)) throw reason;
  }
  await writeTextTransaction(
    versionsDirectory,
    [
      { path, text: snapshotJson },
      ...(configuration
        ? [{ path: "workspace_config.json", text: JSON.stringify(configuration, null, 2) }]
        : []),
      { path: "manifest.json", text: JSON.stringify(manifest, null, 2) },
    ],
    {
      /** Implements isCurrent within filesystem/version-persistence; produces revision === getConnectionRevision(). No arguments. Returns: boolean. */ isCurrent:
        () => revision === getConnectionRevision(),
    },
  );
  return persisted;
}

/** Reads and validates complete manifest history in batches of two, retaining manifest order and draining each batch before propagating failure.
 * @param versionsDirectory Typed versionsDirectory input.
 * @returns Promise of VersionSnapshot[]; rejection follows the stated failure/guard contract.
 * @remarks Branches on !manifest; revision !== getConnectionRevision(); result.status === "rejected". Awaited work: readManifest(versionsDirectory); Promise.allSettled(manifest.allVersions.slice(index, index + 2).map(({ versionLabel }) =>…. Assignments: index.
 * @throws new DOMException("Workspace changed", "AbortError"); result.reason
 */
export async function loadVersionsFromDisk(
  versionsDirectory: FileSystemDirectoryHandle,
): Promise<VersionSnapshot[]> {
  const manifest = await readManifest(versionsDirectory);
  if (!manifest) return [];
  const revision = getConnectionRevision(),
    versions: VersionSnapshot[] = [];
  // Bound reads/queued text retention alongside the two CPU lanes; preserve manifest order.
  for (let index = 0; index < manifest.allVersions.length; index += 2) {
    if (revision !== getConnectionRevision())
      throw new DOMException("Workspace changed", "AbortError");
    const batch = await Promise.allSettled(
      manifest.allVersions
        .slice(index, index + 2)
        .map(
          /** Runs the manifest.allVersions.slice(index, index + 2).map; produces readVersion(versionsDirectory, versionLabel). Inputs: props. Returns: Promise<VersionSnapshot>. */ ({
            versionLabel,
          }) => readVersion(versionsDirectory, versionLabel),
        ),
    );
    for (const result of batch) {
      if (result.status === "rejected") throw result.reason;
      versions.push(result.value);
    }
  }
  return versions;
}

/** Loads only the manifest’s active snapshot so workspace startup need not wait for the rest of history.
 * @param versionsDirectory Typed versionsDirectory input.
 * @returns Promise of VersionSnapshot | null; rejection follows the stated failure/guard contract.
 * @remarks Branches on !manifest. Awaited work: readManifest(versionsDirectory).
 */
export async function loadLatestVersionFromDisk(
  versionsDirectory: FileSystemDirectoryHandle,
): Promise<VersionSnapshot | null> {
  const manifest = await readManifest(versionsDirectory);
  if (!manifest) return null;
  const latestLabel = manifest.latestVersion || manifest.allVersions.at(-1)?.versionLabel;
  return latestLabel ? readVersion(versionsDirectory, latestLabel) : null;
}
