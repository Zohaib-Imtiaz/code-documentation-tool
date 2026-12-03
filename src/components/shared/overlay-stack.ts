import type { DismissLayer } from "components/shared/overlay-stack.d";
import { createContext } from "react";

export const OverlayParentContext = createContext<symbol | null>(null);

/** Implements createDismissStack within components/shared/overlay-stack; produces { add(layer: DismissLayer): () => void { layers.push(layer); return () => { const index = layers.indexOf(layer); if (index >= 0) layers.splice(index, 1); }; },….
 * @returns { add(layer: DismissLayer): () => void; readonly size: number; topModal(): HTMLElement | null; escape(): boolean; outside(target: Node): void; } produced by the described calculation or render.
 */
export function createDismissStack() {
  const layers: DismissLayer[] = [];

  /** Implements isDescendant within components/shared/overlay-stack; produces true or false.
   * @param child Typed child input.
   * @param parent Typed parent input.
   * @returns boolean produced by the described calculation or render.
   * @remarks Branches on id === parent.id. Assignments: id.
   */
  const isDescendant = (child: DismissLayer, parent: DismissLayer): boolean => {
    const visited = new Set<symbol>();
    let id = child.parent;
    while (id && !visited.has(id)) {
      if (id === parent.id) return true;
      visited.add(id);
      id =
        layers.find(
          /** Runs the layers.find; produces layer.id === id. Inputs: layer. Returns: boolean. */ (
            layer,
          ) => layer.id === id,
        )?.parent ?? null;
    }
    return false;
  };

  /** Implements rank within components/shared/overlay-stack; produces { order, depth }.
   * @param layer Typed layer input.
   * @returns { order: number; depth: number } produced by the described calculation or render.
   * @remarks Branches on !parent. Assignments: order, depth, id.
   */
  const rank = (layer: DismissLayer): { order: number; depth: number } => {
    let order = layers.indexOf(layer),
      depth = 0,
      id = layer.parent;
    const visited = new Set<symbol>();
    while (id && !visited.has(id)) {
      visited.add(id);
      const parent = layers.find(
        /** Runs the layers.find; produces entry.id === id. Inputs: entry. Returns: boolean. */ (
          entry,
        ) => entry.id === id,
      );
      if (!parent) break;
      order = Math.max(order, layers.indexOf(parent));
      depth += 1;
      id = parent.parent;
    }
    return { order, depth };
  };

  /** Implements ordered within components/shared/overlay-stack; produces layers.filter((layer) => layer.surface.isConnected) .sort((a, b) => { const left = rank(a), right = rank(b); return left.order - right.order || left.depth - ri….
   * @returns DismissLayer[] produced by the described calculation or render.
   */
  const ordered = (): DismissLayer[] =>
    layers
      .filter(
        /** Runs the layers.filter; produces layer.surface.isConnected. Inputs: layer. Returns: boolean. */ (
          layer,
        ) => layer.surface.isConnected,
      )
      .sort(
        /** Runs the layers.filter((layer) => layer.surface.isConnected) .sort; produces left.order - right.order || left.depth - right.depth. Inputs: a, b. Returns: number. */ (
          a,
          b,
        ) => {
          const left = rank(a),
            right = rank(b);
          return left.order - right.order || left.depth - right.depth;
        },
      );
  return {
    /** Implements add within components/shared/overlay-stack; produces () => { const index = layers.indexOf(layer); if (index >= 0) layers.splice(index, 1); }.
     * @param layer Typed layer input.
     * @returns () => void produced by the described calculation or render.
     */
    add(layer: DismissLayer): () => void {
      layers.push(layer);
      return /** Runs the returned cleanup/subscription callback; delegates to layers.indexOf, layers.splice. No arguments. Returns: void; effect only. Guards: index >= 0. */ () => {
        const index = layers.indexOf(layer);
        if (index >= 0) layers.splice(index, 1);
      };
    },

    /** Implements size within components/shared/overlay-stack; produces layers.length.
     * @returns number produced by the described calculation or render.
     */
    get size(): number {
      return layers.length;
    },

    /** Implements topModal within components/shared/overlay-stack; produces ordered().findLast((layer) => layer.modal)?.surface ?? null.
     * @returns HTMLElement | null produced by the described calculation or render.
     */
    topModal(): HTMLElement | null {
      return (
        ordered().findLast(
          /** Runs the ordered().findLast callback; produces layer.modal. Inputs: layer. Returns: boolean | undefined. */ (
            layer,
          ) => layer.modal,
        )?.surface ?? null
      );
    },

    /** Implements escape within components/shared/overlay-stack; produces false or true.
     * @returns boolean produced by the described calculation or render.
     * @remarks Branches on !top.
     */
    escape(): boolean {
      const top = ordered().at(-1);
      if (!top) return false;
      top.onEscape();
      return true;
    },

    /** Implements outside within components/shared/overlay-stack; delegates to ordered, entries.filter, entries.reverse, inside.some, layer.onOutside.
     * @param target Typed target input.
     * @returns No return value; applies the described interaction or side effect.
     * @remarks Branches on layer.modal; inside.some((child) => child.id === layer.id || isDescendant(child, layer)).
     */
    outside(target: Node): void {
      const entries = ordered();
      const inside = entries.filter(
        /** Runs the entries.filter; produces layer.root.contains(target) || layer.surface.contains(target). Inputs: layer. Returns: boolean. */ (
          layer,
        ) => layer.root.contains(target) || layer.surface.contains(target),
      );
      for (const layer of entries.reverse()) {
        if (layer.modal) break;
        if (
          inside.some(
            /** Runs the inside.some; produces child.id === layer.id || isDescendant(child, layer). Inputs: child. Returns: boolean. */ (
              child,
            ) => child.id === layer.id || isDescendant(child, layer),
          )
        )
          continue;
        layer.onOutside?.();
      }
    },
  };
}

const stack = createDismissStack();

/** Implements onKeyDown within components/shared/overlay-stack; delegates to event.preventDefault, event.stopImmediatePropagation, stack.escape.
 * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on event.key !== "Escape" || event.isComposing || !stack.size.
 */
function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.isComposing || !stack.size) return;
  // Consume before native dialog cancellation or unrelated listeners can dismiss a parent.
  event.preventDefault();
  event.stopImmediatePropagation();
  stack.escape();
}

/** Implements onPointerDown within components/shared/overlay-stack; delegates to stack.outside.
 * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on event.target instanceof Node.
 */
function onPointerDown(event: PointerEvent): void {
  if (event.target instanceof Node) stack.outside(event.target);
}

/** Implements registerDismissLayer within components/shared/overlay-stack; produces () => { remove(); if (!stack.size) { document.removeEventListener("keydown", onKeyDown, true); document.removeEventListener("pointerdown", onPointerDown, true)….
 * @param layer Typed layer input.
 * @returns () => void produced by the described calculation or render.
 * @remarks Branches on !stack.size.
 */
export function registerDismissLayer(layer: DismissLayer): () => void {
  if (!stack.size) {
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown, true);
  }
  const remove = stack.add(layer);
  return /** Runs the returned cleanup/subscription callback; delegates to remove, document.removeEventListener. No arguments. Returns: void; effect only. Guards: !stack.size. */ () => {
    remove();
    if (!stack.size) {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
    }
  };
}

/** Implements getTopModalSurface within components/shared/overlay-stack; produces stack.topModal().
 * @returns HTMLElement | null produced by the described calculation or render.
 */
export function getTopModalSurface(): HTMLElement | null {
  return stack.topModal();
}

export type { DismissLayer } from "components/shared/overlay-stack.d";
