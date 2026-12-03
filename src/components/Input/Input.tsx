import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import Button from "components/Button/Button";
import Icon from "components/Icon/Icon";
import type { InputProps } from "components/Input/Input.d";
import structureStyles from "components/Input/Input.module.css";
import { cx } from "components/shared/types";
import { useRef, useState, type ChangeEventHandler, type Ref } from "react";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("Input", structureStyles, motionStyles);

/** Implements assignRef within components/Input/Input; delegates to ref.
 * @param ref Typed ref input.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on typeof ref === "function"; ref. Assignments: ref.current.
 */
function assignRef(ref: Ref<HTMLInputElement> | undefined, value: HTMLInputElement | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** Renders Input using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed InputProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on !enhanced.
 */
export default function Input({
  animation = "default",
  size = "default",
  focusRing = "outside",
  prefix,
  allowClear = false,
  clearLabel: clearLabelOverride,
  onClear,
  className,
  ref,
  value,
  defaultValue,
  onChange,
  ...props
}: InputProps): React.ReactElement {
  "use memo";
  const { t } = useTranslation();
  const clearLabel = clearLabelOverride ?? t("ui.clear.input");

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? "");
  const displayedValue = value === undefined ? uncontrolledValue : value;
  const enhanced = Boolean(prefix || allowClear);

  /** Implements handleChange within components/Input/Input; delegates to onChange.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on value === undefined.
   */
  const handleChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    if (value === undefined) setUncontrolledValue(event.currentTarget.value);
    onChange?.(event);
  };

  /** Implements clear within components/Input/Input; delegates to onClear, requestAnimationFrame.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on value === undefined.
   */
  const clear = (): void => {
    if (value === undefined) setUncontrolledValue("");
    onClear?.();
    requestAnimationFrame(
      /** Runs the requestAnimationFrame callback; produces inputRef.current?.focus(). No arguments. Returns: void | undefined. */ () =>
        inputRef.current?.focus(),
    );
  };
  const input = (
    <input
      data-dv-animation={animation}
      {...props}
      ref={
        /** Runs the ref event/render callback; delegates to assignRef. Inputs: node. Returns: void; effect only. Updates: inputRef.current. */ (
          node,
        ) => {
          inputRef.current = node;
          assignRef(ref, node);
        }
      }
      value={value}
      defaultValue={value === undefined ? defaultValue : undefined}
      onChange={handleChange}
      className={cx(
        styles.input,
        styles[size],
        focusRing === "inside" && styles.insideFocus,
        Boolean(prefix) && styles.withPrefix,
        allowClear && styles.withClear,
        className,
      )}
    />
  );
  if (!enhanced) return input;
  return (
    <span data-dv-animation={animation} className={cx(styles.control, styles[size])}>
      {prefix ? (
        <span data-dv-animation={animation} className={styles.prefix} aria-hidden="true">
          {prefix}
        </span>
      ) : null}
      {input}
      {allowClear && !props.disabled && !props.readOnly && String(displayedValue ?? "").length ? (
        <Button
          animation={animation === "none" ? "none" : undefined}
          startIcon={<Icon name="x" size={14} />}
          className={styles.clear}
          size="compact"
          variant="text"
          iconOnly
          aria-label={clearLabel}
          onClick={clear}
        ></Button>
      ) : null}
    </span>
  );
}

export type { InputProps } from "components/Input/Input.d";
