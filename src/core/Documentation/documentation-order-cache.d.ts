import type { DocumentationWorkItem } from "core/Documentation/Documentation.d";

export interface DocumentationItemOrder {
  items: readonly DocumentationWorkItem[];
  paths: ReadonlySet<string>;
  insertionPositions: ReadonlyMap<string, number>;
}
