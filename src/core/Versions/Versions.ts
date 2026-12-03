import type { VersionManifest, VersionSnapshot } from "core/Versions/Versions.d";
import type { WorkspaceConfiguration } from "core/Workspace/Workspace";
import {
  isActivityEntry,
  isColorMap,
  isDirectoryNode,
  isRecord,
  isRuleMap,
  isSafeFileName,
} from "core/Workspace/Workspace.validation";
import type { ApplicationActivityEntry, DirectoryNode } from "state/application-store";

/** Creates a dated activity record with the supplied user identity and message.
 * @param userId Typed userId input.
 * @param text Typed text input.
 * @param date Typed date input; defaults to new Date().
 * @returns ApplicationActivityEntry produced by the described calculation or render.
 */
export function createActivityLog(
  userId: string,
  text: string,
  date = new Date(),
): ApplicationActivityEntry {
  /** Implements pad within core/Versions/Versions; produces String(value).padStart(size, "0").
   * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
   * @param size Typed size input; defaults to 2.
   * @returns string produced by the described calculation or render.
   */
  const pad = (value: number, size = 2): string => String(value).padStart(size, "0");
  return {
    timestamp: date.toISOString(),
    date: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
    time: `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}.${pad(date.getUTCMilliseconds(), 3)}`,
    userId: userId || "user_default",
    text,
  };
}

/** Finds the next supported version label across all known snapshots rather than only the current view.
 * @param versions Typed versions input.
 * @returns string produced by the described calculation or render.
 */
export function getNextVersionLabel(versions: readonly VersionSnapshot[]): string {
  const greatest = versions.reduce(
    /** Runs the versions.reduce; produces Number.isNaN(parsed) ? maximum : Math.max(maximum, parsed). Inputs: maximum, version. Returns: number. */ (
      maximum,
      version,
    ) => {
      const parsed = Number.parseFloat(version.versionLabel.replace(/^v/i, ""));
      return Number.isNaN(parsed) ? maximum : Math.max(maximum, parsed);
    },
    0,
  );
  return `v${Math.floor(greatest) + 1}.0`;
}

/** Extracts the version’s configuration with compatibility for original flattened snapshot fields.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns VersionSnapshot["filterConfig"] produced by the described calculation or render.
 */
export function getVersionConfiguration(
  configuration: WorkspaceConfiguration,
): VersionSnapshot["filterConfig"] {
  return structuredClone({
    layers: configuration.layers,
    contentTags: configuration.contentTags,
    layerRules: configuration.layerRules,
    contentTagRules: configuration.contentTagRules,
  });
}

/** Clones the tree/configuration/log inputs into an independently owned snapshot, preserving the supplied intent, completion and draft metadata.
 * @param input Validated command input or unknown external data to validate before use.
 * @returns VersionSnapshot produced by the described calculation or render.
 */
export function createVersionSnapshot(input: {
  versionLabel: string;
  treeData: DirectoryNode;
  configuration: WorkspaceConfiguration;
  logs: readonly ApplicationActivityEntry[];
  timestamp?: string;
  persisted?: boolean;
  intent?: string;
  done?: string;
  draft?: boolean;
}): VersionSnapshot {
  return {
    versionLabel: input.versionLabel,
    timestamp: input.timestamp ?? new Date().toISOString(),
    persisted: input.persisted ?? false,
    draft: input.draft ?? false,
    intent: input.intent || undefined,
    done: input.done || undefined,
    treeData: structuredClone(input.treeData),
    filterConfig: getVersionConfiguration(input.configuration),
    logs: input.logs.map(
      /** Runs the input.logs.map; produces ({ ...entry }). Inputs: entry. Returns: the projected value described above. */ (
        entry,
      ) => ({ ...entry }),
    ),
  };
}

/** Builds an ordered manifest from available snapshots and the chosen latest-version label.
 * @param versions Typed versions input.
 * @param latestVersion Typed latestVersion input.
 * @returns VersionManifest produced by the described calculation or render.
 */
export function createVersionManifest(
  versions: readonly VersionSnapshot[],
  latestVersion: string,
): VersionManifest {
  return {
    latestVersion,
    allVersions: versions.map(
      /** Runs the versions.map; produces ({ versionLabel, timestamp, intent, done }). Inputs: props. Returns: { versionLabel: string; timestamp: string; intent: string | undefined; done: string | undefined; }. */ ({
        versionLabel,
        timestamp,
        intent,
        done,
      }) => ({ versionLabel, timestamp, intent, done }),
    ),
  };
}

/** Checks a candidate snapshot against the shared runtime validator instead of trusting TypeScript casts on disk data.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is VersionSnapshot produced by the described calculation or render.
 */
export function isVersionSnapshot(value: unknown): value is VersionSnapshot {
  return getVersionSnapshotValidationError(value) === null;
}

/** Accepts supported full timestamps and the original application’s time-only version timestamps.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is string produced by the described calculation or render.
 * @remarks Branches on typeof value !== "string".
 */
function isVersionTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  // Original saves used getFormattedTime(), with no date. Preserve that display value.
  return (
    /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/.test(value) ||
    Number.isFinite(Date.parse(value))
  );
}

/** Returns a precise invalid-snapshot reason, or null when the complete candidate satisfies runtime validation.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string | null produced by the described calculation or render.
 * @remarks Branches on !isRecord(value); value.schemaVersion !== undefined && value.schemaVersion !== 1; !isSafeFileName(value.versionLabel).
 */
export function getVersionSnapshotValidationError(value: unknown): string | null {
  if (!isRecord(value)) return "snapshot must be an object";
  if (value.schemaVersion !== undefined && value.schemaVersion !== 1)
    return "unsupported schemaVersion";
  if (!isSafeFileName(value.versionLabel)) return "versionLabel must be a safe file name";
  if (!isVersionTimestamp(value.timestamp))
    return "timestamp must be a date or a valid HH:mm[:ss[.SSS]] time";
  if (!isDirectoryNode(value.treeData))
    return "treeData has invalid node types, names, paths, metadata, children or size/depth";
  if (!isRecord(value.filterConfig)) return "filterConfig must be an object";
  for (const key of ["layers", "contentTags"])
    if (!isColorMap(value.filterConfig[key]))
      return `filterConfig.${key} must contain named colors`;
  for (const key of ["layerRules", "contentTagRules"])
    if (!isRuleMap(value.filterConfig[key]))
      return `filterConfig.${key} must contain valid names, paths and extensions arrays`;
  if (!Array.isArray(value.logs) || !value.logs.every(isActivityEntry))
    return "logs must contain activity entries with text and optional string date/time/user fields";
  for (const key of ["intent", "done"])
    if (value[key] !== undefined && typeof value[key] !== "string")
      return `${key} must be a string`;
  for (const key of ["persisted", "draft"])
    if (value[key] !== undefined && typeof value[key] !== "boolean")
      return `${key} must be a boolean`;
  return null;
}

/** Validates the authoritative index, supported labels and unique entries before history is loaded or written.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is VersionManifest produced by the described calculation or render.
 * @remarks Branches on !isRecord(value) || !isSafeFileName(value.latestVersion) || !Array.isArray(value.allVersi…; !isRecord(entry) || !isSafeFileName(entry.versionLabel) || labels.has(entry.versionLabel); !["timestamp", "intent", "done"].every((key) => entry[key] === undefined || typeof entry[….
 */
export function isVersionManifest(value: unknown): value is VersionManifest {
  if (!isRecord(value) || !isSafeFileName(value.latestVersion) || !Array.isArray(value.allVersions))
    return false;
  const labels = new Set<string>();
  for (const entry of value.allVersions) {
    if (!isRecord(entry) || !isSafeFileName(entry.versionLabel) || labels.has(entry.versionLabel))
      return false;
    if (
      !["timestamp", "intent", "done"].every(
        /** Runs the ["timestamp", "intent", "done"].every; produces entry[key] === undefined || typeof entry[key] === "string". Inputs: key. Returns: boolean. */ (
          key,
        ) => entry[key] === undefined || typeof entry[key] === "string",
      )
    )
      return false;
    labels.add(entry.versionLabel);
  }
  return (
    labels.has(value.latestVersion) &&
    (value.schemaVersion === undefined || value.schemaVersion === 1)
  );
}

export type { VersionManifest, VersionSnapshot } from "core/Versions/Versions.d";
