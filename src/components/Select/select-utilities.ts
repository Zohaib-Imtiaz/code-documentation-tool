import { type SelectOption } from "components/shared/types";

/** Builds the default stable key for a typed Select option.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 */
export function defaultOptionKey<T>(value: T): string {
  return String(value);
}

/** Uses the consumer’s option-key strategy or the shared default to identify a Select option.
 * @param option Typed option input.
 * @param getOptionKey Typed getOptionKey input.
 * @returns string produced by the described calculation or render.
 */
export function keyFor<T>(option: SelectOption<T>, getOptionKey: (value: T) => string): string {
  return getOptionKey(option.value);
}

/** Finds the next enabled option/item with bounded wraparound search; returns -1 when no enabled target exists.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @param start Typed start input.
 * @param direction Typed direction input.
 * @returns number produced by the described calculation or render.
 * @remarks Branches on !options.length; !options[index]?.disabled. Assignments: step.
 */
export function nextEnabled<T>(
  options: readonly SelectOption<T>[],
  start: number,
  direction: 1 | -1,
): number {
  if (!options.length) return -1;
  for (let step = 0; step < options.length; step += 1) {
    const index = (start + step * direction + options.length * 2) % options.length;
    if (!options[index]?.disabled) return index;
  }
  return -1;
}
