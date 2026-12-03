import type { WorkspaceConfiguration } from "core/Workspace/Workspace";

export type TagManagerInput = Pick<
  WorkspaceConfiguration,
  "layers" | "contentTags" | "layerRules" | "contentTagRules"
>;

export interface TagRuleUpdateSummary {
  layerAssignmentsChanged: number;
  contentTagSetsChanged: number;
}
