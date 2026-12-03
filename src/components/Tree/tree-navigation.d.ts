export interface TreeNavigationRow {
  id: string;
  parentId: string | null;
  label: string;
  hasChildren: boolean;
  expanded: boolean;
  disabled?: boolean;
}

export type TreeNavigationAction =
  { type: "focus" | "select" | "toggle"; id: string } | { type: "expand-siblings"; ids: string[] };

export interface TreeFocusState {
  id: string | null;
  rows: readonly TreeNavigationRow[];
}
