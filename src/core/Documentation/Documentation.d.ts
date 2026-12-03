export type DocumentationScope = "all" | "current" | "focused";

export interface DocumentationWarningState {
  descriptionGenerated: boolean;
  purposeGenerated: boolean;
  descriptionUndocumented: boolean;
  purposeUndocumented: boolean;
  descriptionStatus: "generated" | "undocumented" | "documented";
  purposeStatus: "generated" | "undocumented" | "documented";
  descriptionWarning: string;
  purposeWarning: string;
}

export interface DocumentationHealth {
  total: number;
  described: number;
  purposeful: number;
  tagged: number;
  contentTagged: number;
  unassigned: number;
  generatedDescription: number;
  generatedPurpose: number;
}

export interface DocumentationWorkItem {
  readonly path: string;
  readonly name: string;
  readonly type: "file" | "folder";
  readonly issues: readonly string[];
  readonly score: number;
}

export interface DocumentationConfiguration {
  layers?: Record<string, string>;
  contentTags?: Record<string, string>;
}
