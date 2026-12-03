import { getTopModalSurface } from "components/shared/overlay-stack";

/** Implements canFocus within components/shared/focus; produces false or element.getClientRects().length > 0.
 * @param element Typed element input.
 * @returns boolean produced by the described calculation or render.
 * @remarks Branches on !element.isConnected || element.closest("[hidden], [inert], [aria-hidden='true'], dialog:…; style.display === "none" || style.visibility === "hidden" || style.visibility === "collap…. Assignments: current.
 */
export function canFocus(element: HTMLElement): boolean {
  if (
    !element.isConnected ||
    element.closest("[hidden], [inert], [aria-hidden='true'], dialog:not([open])") ||
    element.matches(":disabled")
  )
    return false;
  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    const style = getComputedStyle(current);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse"
    )
      return false;
  }
  return element.getClientRects().length > 0;
}

/** Implements getTabbableElements within components/shared/focus; produces elements.filter((element) => { if (!(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name) return true; const group = elements.fil….
 * @param container Typed container input.
 * @returns HTMLElement[] produced by the described calculation or render.
 */
export function getTabbableElements(container: HTMLElement): HTMLElement[] {
  const elements = Array.from(
    container.querySelectorAll<HTMLElement>(
      "button, input, textarea, select, a[href], area[href], summary, [tabindex], [contenteditable='true'], audio[controls], video[controls]",
    ),
  ).filter(
    /** Runs the Array.from(container.querySelectorAll<HTMLElement>("button, input, textarea, select, a[href], area[href], summary, [tabindex], [contenteditable='true'], audio[controls], video[controls]")) .filter; produces element.tabIndex >= 0 && canFocus(element). Inputs: element. Returns: boolean. */ (
      element,
    ) => element.tabIndex >= 0 && canFocus(element),
  );
  return elements
    .filter(
      /** Runs the elements.filter; produces true or element === (group.find((candidate) => candidate.checked) ?? group[0]). Inputs: element. Returns: boolean. Guards: !(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name. */ (
        element,
      ) => {
        if (!(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name)
          return true;
        const group = elements.filter(
          /** Runs the elements.filter; produces candidate instanceof HTMLInputElement && candidate.type === "radio" && candidate.name === element.name && candidate.form === element.form. Inputs: candidate. Returns: candidate is HTMLInputElement. */ (
            candidate,
          ): candidate is HTMLInputElement =>
            candidate instanceof HTMLInputElement &&
            candidate.type === "radio" &&
            candidate.name === element.name &&
            candidate.form === element.form,
        );
        return (
          element ===
          (group.find(
            /** Runs the group.find; produces candidate.checked. Inputs: candidate. Returns: boolean. */ (
              candidate,
            ) => candidate.checked,
          ) ?? group[0])
        );
      },
    )
    .sort(
      /** Runs the elements.filter((element) => { if (!(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name) return true; const group = elements.filter((candidate): candidate is HTMLInputElement => candidate instanceof HTMLInputElement && candidate.type === "radio" && candidate.name === element.name && candidate.form === element.form); return element === (group.find((candidate) => candidate.checked) ?? group[0]); }).sort; produces (a.tabIndex > 0 ? a.tabIndex : Infinity) - (b.tabIndex > 0 ? b.tabIndex : Infinity). Inputs: a, b. Returns: number. */ (
        a,
        b,
      ) => (a.tabIndex > 0 ? a.tabIndex : Infinity) - (b.tabIndex > 0 ? b.tabIndex : Infinity),
    );
}

/** Restores focus to an eligible connected invoker without moving focus into hidden or inert content.
 * @param target Typed target input.
 * @returns No return value; applies the described interaction or side effect.
 */
export function restoreFocus(target: HTMLElement | null): void {
  requestAnimationFrame(
    /** Runs the requestAnimationFrame callback; delegates to canFocus, getTopModalSurface, modal.contains, target.focus. No arguments. Returns: void; effect only. Guards: !target || !canFocus(target); !modal || modal.contains(target). */ () => {
      if (!target || !canFocus(target)) return;
      const modal = getTopModalSurface();
      if (!modal || modal.contains(target)) target.focus({ preventScroll: true });
    },
  );
}

/** Moves Tab focus beyond the popup’s invoker in the containing document rather than trapping focus in a nonmodal dropdown.
 * @param trigger Typed trigger input.
 * @param surface Typed surface input.
 * @param backwards Typed backwards input.
 * @returns boolean produced by the described calculation or render.
 * @remarks Branches on !trigger; next.
 */
export function moveFocusOutsidePopup(
  trigger: HTMLElement | null,
  surface: HTMLElement | null,
  backwards: boolean,
): boolean {
  if (!trigger) return false;
  const scope = getTopModalSurface() ?? document.body;
  const elements = getTabbableElements(scope).filter(
    /** Runs the getTabbableElements(scope).filter; produces !surface?.contains(element). Inputs: element. Returns: boolean. */ (
      element,
    ) => !surface?.contains(element),
  );
  const index = elements.indexOf(trigger);
  const next = index < 0 ? undefined : elements[index + (backwards ? -1 : 1)];
  if (next) {
    next.focus();
    return true;
  }
  trigger.focus();
  return false;
}

/** Contains modal Tab traversal within eligible visible controls while handling empty focusable regions.
 * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
 * @param container Typed container input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on event.key !== "Tab" || event.defaultPrevented; !first; event.shiftKey && (document.activeElement === first || !elements.includes(document.active….
 */
export function containTab(event: KeyboardEvent, container: HTMLElement): void {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const elements = getTabbableElements(container);
  const first = elements[0],
    last = elements.at(-1);
  if (!first) {
    event.preventDefault();
    container.focus();
  } else if (
    event.shiftKey &&
    (document.activeElement === first || !elements.includes(document.activeElement as HTMLElement))
  ) {
    event.preventDefault();
    last?.focus();
  } else if (
    !event.shiftKey &&
    (document.activeElement === last || !elements.includes(document.activeElement as HTMLElement))
  ) {
    event.preventDefault();
    first.focus();
  }
}
