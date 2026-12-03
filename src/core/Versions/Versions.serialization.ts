import {
  getVersionSnapshotValidationError,
  isVersionSnapshot,
  type VersionSnapshot,
} from "core/Versions/Versions";
import { isRecord } from "core/Workspace/Workspace.validation";

/** Validates original and current saved snapshot shapes before normalizing them into one runtime representation.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @param expectedLabel Typed expectedLabel input.
 * @returns VersionSnapshot produced by the described calculation or render.
 * @remarks Branches on !isRecord(value); value.versionLabel !== expectedLabel; value.schemaVersion === undefined. Assignments: candidate.
 * @throws invalid("snapshot must be an object"); invalid("versionLabel does not match its manifest entry and file name"); invalid("filterConfig must be an object")
 */
export function parsePersistedVersionSnapshot(
  value: unknown,
  expectedLabel: string,
): VersionSnapshot {
  /** Implements invalid within core/Versions/Versions.serialization; produces new Error(`Invalid version '${expectedLabel}': ${detail}. Existing history was not overwritten.`).
   * @param detail Typed detail input.
   * @returns Error produced by the described calculation or render.
   */
  const invalid = (detail: string): Error =>
    new Error(
      `Invalid version '${expectedLabel}': ${detail}. Existing history was not overwritten.`,
    );
  if (!isRecord(value)) throw invalid("snapshot must be an object");
  if (value.versionLabel !== expectedLabel)
    throw invalid("versionLabel does not match its manifest entry and file name");

  let candidate: unknown = value;
  if (value.schemaVersion === undefined) {
    // The original restore used version.filterConfig || version; rules were added later.
    const source = value.filterConfig === undefined ? value : value.filterConfig;
    if (!isRecord(source)) throw invalid("filterConfig must be an object");
    candidate = {
      ...value,
      filterConfig: {
        layers: source.layers,
        contentTags: source.contentTags,
        layerRules: source.layerRules === undefined ? {} : source.layerRules,
        contentTagRules: source.contentTagRules === undefined ? {} : source.contentTagRules,
      },
    };
  }
  if (!isVersionSnapshot(candidate))
    throw invalid(getVersionSnapshotValidationError(candidate) ?? "unsupported snapshot");
  return { ...candidate, persisted: true };
}
