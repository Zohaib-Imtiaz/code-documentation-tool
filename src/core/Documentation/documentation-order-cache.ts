import type { DocumentationWorkItem } from "core/Documentation/Documentation.d";
import type { DocumentationItemOrder } from "core/Documentation/documentation-order-cache.d";

const orders = new WeakMap<
  readonly DocumentationWorkItem[],
  WeakMap<readonly string[], DocumentationItemOrder>
>();

/** Returns a stable cached rank lookup used to retain queue ordering across refreshes.
 * @param current Typed current input.
 * @param paths Typed paths input.
 * @returns DocumentationItemOrder produced by the described calculation or render.
 * @remarks Branches on !byPaths; cached; item. Assignments: byPaths.
 */
export function getDocumentationItemOrder(
  current: readonly DocumentationWorkItem[],
  paths: readonly string[],
): DocumentationItemOrder {
  let byPaths = orders.get(current);
  if (!byPaths) {
    byPaths = new WeakMap();
    orders.set(current, byPaths);
  }
  const cached = byPaths.get(paths);
  if (cached) return cached;
  const currentByPath = new Map(
    current.map(
      /** Runs the current.map; produces [item.path, item]. Inputs: item. Returns: [string, DocumentationWorkItem]. */ (
        item,
      ) => [item.path, item],
    ),
  );
  const ordered: DocumentationWorkItem[] = [],
    seen = new Set<string>(),
    insertionPositions = new Map<string, number>();
  for (const path of paths) {
    insertionPositions.set(path, ordered.length);
    const item = currentByPath.get(path);
    if (item) {
      ordered.push(item);
      seen.add(path);
    }
  }
  for (const item of current) if (!seen.has(item.path)) ordered.push(item);
  const order = {
    items: Object.freeze(ordered),
    paths: new Set(currentByPath.keys()),
    insertionPositions,
  };
  byPaths.set(paths, order);
  return order;
}
