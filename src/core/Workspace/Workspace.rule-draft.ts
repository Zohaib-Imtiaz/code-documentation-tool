import type { RuleDefinitionKind, WorkspaceRuleDraft } from "core/Workspace/Workspace.rule-draft.d";

/** Removes a definition and its matching rules from an owned draft without mutating the published workspace or other column.
 * @param draft Current dialog draft.
 * @param kind Architectural layer or content tag.
 * @param name Exact definition identity chosen by the user.
 * @returns An immutable updated draft, or the unchanged draft when the definition no longer exists.
 * @throws Error if removing the last architectural layer would leave no valid fallback.
 */
export function removeRuleDefinition(
  draft: WorkspaceRuleDraft,
  kind: RuleDefinitionKind,
  name: string,
): WorkspaceRuleDraft {
  const values = kind === "layer" ? draft.layers : draft.contentTags;
  const rules = kind === "layer" ? draft.layerRules : draft.contentTagRules;
  if (!Object.hasOwn(values, name)) return draft;
  if (kind === "layer" && Object.keys(values).length <= 1)
    throw new Error("At least one architectural layer must remain available.");
  const nextValues = { ...values },
    nextRules = { ...rules };
  delete nextValues[name];
  delete nextRules[name];
  return kind === "layer"
    ? { ...draft, layers: nextValues, layerRules: nextRules }
    : { ...draft, contentTags: nextValues, contentTagRules: nextRules };
}
