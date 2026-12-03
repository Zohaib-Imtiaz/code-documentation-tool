import type { WorkspaceConfiguration } from "core/Workspace/Workspace";
export type RuleDefinitionKind = "layer" | "content";
export type WorkspaceRuleDraft = Pick<
  WorkspaceConfiguration,
  "layers" | "contentTags" | "layerRules" | "contentTagRules"
>;
