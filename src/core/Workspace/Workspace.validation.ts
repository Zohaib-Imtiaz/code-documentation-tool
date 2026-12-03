import type { WorkspaceConfiguration, WorkspaceRule } from "core/Workspace/Workspace";
import type { WorkspaceImport } from "core/Workspace/Workspace.validation.d";
import type { ApplicationActivityEntry, DirectoryNode } from "state/application-store";

export const MAX_WORKSPACE_JSON_BYTES = 32 * 1024 * 1024;
export const MAX_WORKSPACE_DEPTH = 256;
export const MAX_WORKSPACE_NODES = 500_000;

/** Narrows an unknown value to a non-null, non-array object before inspecting its configuration fields.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is Record<string, unknown> produced by the described calculation or render.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Checks a persisted filename against traversal and platform-invalid characters before disk access.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is string produced by the described calculation or render.
 */
export function isSafeFileName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Boolean(value.trim()) &&
    value === value.trim() &&
    value !== "." &&
    value !== ".." &&
    !/[\\/\0]/.test(value) &&
    value.length <= 255
  );
}

/** Rejects unsafe object-map keys, including prototype-related names.
 * @param key Typed key input.
 * @returns boolean produced by the described calculation or render.
 */
function safeKey(key: string): boolean {
  return !["__proto__", "prototype", "constructor"].includes(key);
}

/** Checks that a candidate list contains only strings within the validator’s length/count limits.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is string[] produced by the described calculation or render.
 */
function strings(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 50_000 &&
    value.every(
      /** Runs the value.every; produces typeof item === "string" && item.length <= 16_384. Inputs: item. Returns: boolean. */ (
        item,
      ) => typeof item === "string" && item.length <= 16_384,
    )
  );
}

/** Validates label-to-color maps, safe keys and supported color values.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is Record<string, string> produced by the described calculation or render.
 */
export function isColorMap(value: unknown): value is Record<string, string> {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      /** Runs the Object.entries(value).every; produces safeKey(key) && Boolean(key.trim()) && typeof color === "string". Inputs: argument1. Returns: boolean. */ ([
        key,
        color,
      ]) => safeKey(key) && Boolean(key.trim()) && typeof color === "string",
    )
  );
}

/** Validates each matching-rule entry and its bounded string arrays.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is Record<string, WorkspaceRule> produced by the described calculation or render.
 */
export function isRuleMap(value: unknown): value is Record<string, WorkspaceRule> {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      /** Runs the Object.entries(value).every; produces safeKey(key) && isRecord(rule) && strings(rule.names) && strings(rule.paths) && strings(rule.extensions). Inputs: argument1. Returns: boolean. */ ([
        key,
        rule,
      ]) =>
        safeKey(key) &&
        isRecord(rule) &&
        strings(rule.names) &&
        strings(rule.paths) &&
        strings(rule.extensions),
    )
  );
}

/** Validates colors, rules and scan settings of an unknown workspace configuration.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is WorkspaceConfiguration produced by the described calculation or render.
 */
export function isWorkspaceConfiguration(value: unknown): value is WorkspaceConfiguration {
  return (
    isRecord(value) &&
    isColorMap(value.layers) &&
    isColorMap(value.contentTags) &&
    isRuleMap(value.layerRules) &&
    isRuleMap(value.contentTagRules) &&
    typeof value.scanExcludes === "string" &&
    typeof value.parseGitignore === "boolean"
  );
}

/** Validates tree types, bounded depth/count, names, parent-relative paths and documentation/tag shapes.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is DirectoryNode produced by the described calculation or render.
 * @remarks Branches on !item || item.depth > MAX_WORKSPACE_DEPTH || paths.size >= MAX_WORKSPACE_NODES; !isRecord(node) || visited.has(node) || !isSafeFileName(node.name) || !["folder", "file"]…; item.parent === null && node.type !== "folder".
 */
export function isDirectoryNode(value: unknown): value is DirectoryNode {
  const stack: Array<{ value: unknown; parent: string | null; depth: number }> = [
    { value, parent: null, depth: 0 },
  ];
  const paths = new Set<string>();
  const visited = new Set<object>();
  while (stack.length) {
    const item = stack.pop();
    if (!item || item.depth > MAX_WORKSPACE_DEPTH || paths.size >= MAX_WORKSPACE_NODES)
      return false;
    const node = item.value;
    if (
      !isRecord(node) ||
      visited.has(node) ||
      !isSafeFileName(node.name) ||
      !["folder", "file"].includes(String(node.type))
    )
      return false;
    if (item.parent === null && node.type !== "folder") return false;
    const expectedPath = item.parent === null ? node.name : `${item.parent}/${node.name}`;
    if (node.path !== expectedPath || paths.has(expectedPath)) return false;
    for (const key of ["description", "purpose", "layer"])
      if (node[key] !== undefined && typeof node[key] !== "string") return false;
    if (node.contentTags !== undefined && !strings(node.contentTags)) return false;
    if (node.children !== undefined && !Array.isArray(node.children)) return false;
    if (node.type === "file" && Array.isArray(node.children) && node.children.length > 0)
      return false;
    visited.add(node);
    paths.add(expectedPath);
    if (Array.isArray(node.children))
      for (const child of node.children)
        stack.push({ value: child, parent: expectedPath, depth: item.depth + 1 });
  }
  return true;
}

/** Checks supported current/original activity timestamps, user identity and log text fields.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns value is ApplicationActivityEntry produced by the described calculation or render.
 */
export function isActivityEntry(value: unknown): value is ApplicationActivityEntry {
  return (
    isRecord(value) &&
    typeof value.text === "string" &&
    ["timestamp", "date", "time", "userId"].every(
      /** Runs the ["timestamp", "date", "time", "userId"].every; produces value[key] === undefined || typeof value[key] === "string". Inputs: key. Returns: boolean. */ (
        key,
      ) => value[key] === undefined || typeof value[key] === "string",
    )
  );
}

/** Accepts supported raw-tree or workspace-backup shapes and rejects unsupported schemas or unsafe tree/configuration input.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns WorkspaceImport produced by the described calculation or render.
 * @remarks Branches on !isRecord(value) || !isDirectoryNode(value.treeData); value.schemaVersion !== undefined && value.schemaVersion !== 1; value.versionLabel !== undefined && !isSafeFileName(value.versionLabel).
 * @throws new Error("Invalid workspace tree: check node names, types, paths, children and size/depth limits."); new Error("Unsupported workspace schema version."); new Error("Invalid workspace version label.")
 */
export function parseWorkspaceImport(value: unknown): WorkspaceImport {
  if (!isRecord(value) || !isDirectoryNode(value.treeData))
    throw new Error(
      "Invalid workspace tree: check node names, types, paths, children and size/depth limits.",
    );
  if (value.schemaVersion !== undefined && value.schemaVersion !== 1)
    throw new Error("Unsupported workspace schema version.");
  if (value.versionLabel !== undefined && !isSafeFileName(value.versionLabel))
    throw new Error("Invalid workspace version label.");
  for (const key of ["layers", "contentTags"])
    if (value[key] !== undefined && !isColorMap(value[key]))
      throw new Error(`Invalid ${key} colors.`);
  for (const key of ["layerRules", "contentTagRules"])
    if (value[key] !== undefined && !isRuleMap(value[key])) throw new Error(`Invalid ${key}.`);
  return value as unknown as WorkspaceImport;
}
