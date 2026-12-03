import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { CheckboxProps } from "components/Checkbox/Checkbox.d";
import structureStyles from "components/Checkbox/Checkbox.module.css";
import { cx } from "components/shared/types";
import type { ChangeEventHandler } from "react";

const styles = bindMotionStyles("Checkbox", structureStyles, motionStyles);

/** Renders Checkbox using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed CheckboxProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Checkbox({
  animation = "default",
  label,
  indeterminate = false,
  className,
  ref,
  id,
  onChange,
  ...props
}: CheckboxProps): React.ReactElement {
  "use memo";

  /** Implements setRef within components/Checkbox/Checkbox; delegates to ref.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on node; typeof ref === "function"; ref. Assignments: node.indeterminate, ref.current.
   */
  const setRef = (node: HTMLInputElement | null): void => {
    if (node) node.indeterminate = indeterminate;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  /** Implements handleChange within components/Checkbox/Checkbox; produces onChange?.(event).
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns void | undefined produced by the described calculation or render.
   */
  const handleChange: ChangeEventHandler<HTMLInputElement> = (event) => onChange?.(event);
  return (
    <label data-dv-animation={animation} className={cx(styles.label, className)}>
      <input {...props} ref={setRef} id={id} type="checkbox" onChange={handleChange} />
      {label ? <span>{label}</span> : null}
    </label>
  );
}

export type { CheckboxProps } from "components/Checkbox/Checkbox.d";
