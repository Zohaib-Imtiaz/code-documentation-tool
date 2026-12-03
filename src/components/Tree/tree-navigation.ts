import type { TreeNavigationAction, TreeNavigationRow } from "components/Tree/tree-navigation.d";

/** Normalizes keyboard focus against enabled visible rows and recovers a surviving ancestor or first enabled row when the previous target disappears.
 * @param rows Typed rows input.
 * @param wanted Typed wanted input.
 * @param previous Typed previous input; defaults to [].
 * @returns string | null produced by the described calculation or render.
 * @remarks Branches on enabled.has(id). Assignments: id.
 */
export function resolveTreeFocus(
  rows: readonly TreeNavigationRow[],
  wanted: string | null,
  previous: readonly TreeNavigationRow[] = [],
): string | null {
  const enabled = new Set(
    rows
      .filter(
        /** Runs the rows.filter; produces !row.disabled. Inputs: row. Returns: boolean. */ (row) =>
          !row.disabled,
      )
      .map(
        /** Runs the rows.filter((row) => !row.disabled).map; produces row.id. Inputs: row. Returns: string. */ (
          row,
        ) => row.id,
      ),
  );
  const parents = new Map(
    [...previous, ...rows].map(
      /** Runs the [...previous, ...rows].map; produces [row.id, row.parentId]. Inputs: row. Returns: [string, string | null]. */ (
        row,
      ) => [row.id, row.parentId],
    ),
  );
  const visited = new Set<string>();
  let id = wanted;
  while (id && !visited.has(id)) {
    if (enabled.has(id)) return id;
    visited.add(id);
    id = parents.get(id) ?? null;
  }
  return (
    rows.find(
      /** Runs the rows.find; produces !row.disabled. Inputs: row. Returns: boolean. */ (row) =>
        !row.disabled,
    )?.id ?? null
  );
}

/** Maps tree keyboard commands to focus, selection, expansion or sibling-expansion actions without mutating consumer state.
 * @param rows Typed rows input.
 * @param focused Typed focused input.
 * @param key Typed key input.
 * @returns TreeNavigationAction | null produced by the described calculation or render.
 * @remarks Branches on !row; key === "ArrowDown"; key === "ArrowUp".
 */
export function getTreeNavigationAction(
  rows: readonly TreeNavigationRow[],
  focused: string | null,
  key: string,
): TreeNavigationAction | null {
  const index = rows.findIndex(
    /** Runs the rows.findIndex callback; produces row.id === focused && !row.disabled. Inputs: row. Returns: boolean. */ (
      row,
    ) => row.id === focused && !row.disabled,
  );
  const row = rows[index];
  if (!row) return null;

  /** Implements focus within components/Tree/tree-navigation; produces { type: "focus", id: next.id } or null.
   * @param start Typed start input.
   * @param direction Typed direction input.
   * @returns TreeNavigationAction | null produced by the described calculation or render.
   * @remarks Branches on next && !next.disabled. Assignments: target.
   */
  const focus = (start: number, direction: 1 | -1): TreeNavigationAction | null => {
    for (let target = start; target >= 0 && target < rows.length; target += direction) {
      const next = rows[target];
      if (next && !next.disabled) return { type: "focus", id: next.id };
    }
    return null;
  };
  if (key === "ArrowDown") return focus(index + 1, 1);
  if (key === "ArrowUp") return focus(index - 1, -1);
  if (key === "Home") return focus(0, 1);
  if (key === "End") return focus(rows.length - 1, -1);
  if (key === "ArrowRight" && row.hasChildren) {
    if (!row.expanded) return { type: "toggle", id: row.id };
    const child = rows.find(
      /** Runs the rows.find; produces candidate.parentId === row.id && !candidate.disabled. Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => candidate.parentId === row.id && !candidate.disabled,
    );
    return child ? { type: "focus", id: child.id } : null;
  }
  if (key === "ArrowLeft") {
    if (row.expanded) return { type: "toggle", id: row.id };
    const parent = rows.find(
      /** Runs the rows.find; produces candidate.id === row.parentId && !candidate.disabled. Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => candidate.id === row.parentId && !candidate.disabled,
    );
    return parent ? { type: "focus", id: parent.id } : null;
  }
  if (key === "Enter") return { type: row.hasChildren ? "toggle" : "select", id: row.id };
  if (key === " ") return { type: "select", id: row.id };
  if (key === "*")
    return {
      type: "expand-siblings",
      ids: rows
        .filter(
          /** Runs the rows.filter; produces candidate.parentId === row.parentId && candidate.hasChildren && !candidate.disabled. Inputs: candidate. Returns: boolean. */ (
            candidate,
          ) => candidate.parentId === row.parentId && candidate.hasChildren && !candidate.disabled,
        )
        .map(
          /** Runs the rows.filter((candidate) => candidate.parentId === row.parentId && candidate.hasChildren && !candidate.disabled).map; produces candidate.id. Inputs: candidate. Returns: string. */ (
            candidate,
          ) => candidate.id,
        ),
    };
  return null;
}

export type { TreeNavigationAction, TreeNavigationRow } from "components/Tree/tree-navigation.d";
