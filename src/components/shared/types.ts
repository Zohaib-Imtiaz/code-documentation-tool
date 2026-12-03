import type { ReactNode } from "react";

/** Combines truthy CSS class names into the component’s class attribute.
 * @param values Typed values input.
 * @returns string produced by the described calculation or render.
 */
export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

/** Extracts readable text from supported React-node values without cloning or rewriting consumer elements.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on typeof value === "string" || typeof value === "number".
 */
export function getReactNodeText(value: ReactNode): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  return "";
}

export type {
  ControlSize,
  Placement,
  RenderOptionState,
  SelectOption,
} from "components/shared/types.d";
