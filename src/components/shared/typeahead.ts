import type { TypeaheadState } from "components/shared/typeahead.d";

/** Updates the timed typeahead buffer, resetting expired sequences and preserving repeated-character cycling.
 * @param state Typed state input.
 * @param key Typed key input.
 * @param time Typed time input.
 * @returns string produced by the described calculation or render.
 * @remarks Assignments: state.query, state.time.
 */
export function updateTypeahead(state: TypeaheadState, key: string, time: number): string {
  state.query = time - state.time > 700 ? key.toLowerCase() : state.query + key.toLowerCase();
  state.time = time;
  return [...state.query].every(
    /** Runs the [...state.query].every; produces letter === state.query[0]. Inputs: letter. Returns: boolean. */ (
      letter,
    ) => letter === state.query[0],
  )
    ? (state.query[0] ?? "")
    : state.query;
}

/** Finds the next matching enabled label using normalized text and circular search.
 * @param labels Typed labels input.
 * @param currentIndex Typed currentIndex input.
 * @param query Typed query input.
 * @returns number produced by the described calculation or render.
 * @remarks Branches on labels[index]?.toLowerCase().startsWith(query). Assignments: step.
 */
export function findTypeaheadIndex(
  labels: readonly string[],
  currentIndex: number,
  query: string,
): number {
  // Continue a multi-character match at the current row; repeated keys cycle instead.
  const start = query.length > 1 ? Math.max(currentIndex, 0) : currentIndex + 1;
  for (let step = 0; step < labels.length; step += 1) {
    const index = (start + step + labels.length) % labels.length;
    if (labels[index]?.toLowerCase().startsWith(query)) return index;
  }
  return -1;
}

export type { TypeaheadState } from "components/shared/typeahead.d";
