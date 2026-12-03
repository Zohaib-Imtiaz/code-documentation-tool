import type { WorkspaceConfiguration } from "core/Workspace/Workspace";
import { withCompleteWorkspaceRules } from "core/Workspace/Workspace.configuration";
import { isRecord, isColorMap, isRuleMap } from "core/Workspace/Workspace.validation";

/** Validates incoming workspace colors, matching rules and scan options before merging them with defaults and completing rule entries.
 * @param current Typed current input.
 * @param incoming Typed incoming input.
 * @returns WorkspaceConfiguration produced by the described calculation or render.
 * @remarks Branches on !isRecord(incoming); incoming[key] !== undefined && !isColorMap(incoming[key]); incoming[key] !== undefined && !isRuleMap(incoming[key]).
 * @throws new Error(`Invalid workspace ${key}.`); new Error("Invalid workspace scan exclusions."); new Error("Invalid gitignore preference.")
 */
export function mergeWorkspaceConfiguration(
  current: WorkspaceConfiguration,
  incoming: unknown,
): WorkspaceConfiguration {
  if (!isRecord(incoming)) return current;
  for (const key of ["layers", "contentTags"])
    if (incoming[key] !== undefined && !isColorMap(incoming[key]))
      throw new Error(`Invalid workspace ${key}.`);
  for (const key of ["layerRules", "contentTagRules"])
    if (incoming[key] !== undefined && !isRuleMap(incoming[key]))
      throw new Error(`Invalid workspace ${key}.`);
  if (incoming.scanExcludes !== undefined && typeof incoming.scanExcludes !== "string")
    throw new Error("Invalid workspace scan exclusions.");
  if (incoming.parseGitignore !== undefined && typeof incoming.parseGitignore !== "boolean")
    throw new Error("Invalid gitignore preference.");
  return withCompleteWorkspaceRules({
    ...current,
    layers: isColorMap(incoming.layers) ? incoming.layers : current.layers,
    contentTags: isColorMap(incoming.contentTags) ? incoming.contentTags : current.contentTags,
    layerRules: isRuleMap(incoming.layerRules) ? incoming.layerRules : current.layerRules,
    contentTagRules: isRuleMap(incoming.contentTagRules)
      ? incoming.contentTagRules
      : current.contentTagRules,
    scanExcludes:
      typeof incoming.scanExcludes === "string" ? incoming.scanExcludes : current.scanExcludes,
    parseGitignore:
      typeof incoming.parseGitignore === "boolean"
        ? incoming.parseGitignore
        : current.parseGitignore,
  });
}
