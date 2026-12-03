import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { FieldProps, FieldRenderContext } from "components/Field/Field.d";
import structureStyles from "components/Field/Field.module.css";
import { cx } from "components/shared/types";
import { useId } from "react";

const styles = bindMotionStyles("Field", structureStyles, motionStyles);

/** Renders Field using its typed props and shared theme/component contracts; exposes alert semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed FieldProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on kind === "group".
 */
export default function Field({
  animation = "default",
  label,
  description,
  descriptionPlacement = "before",
  error,
  required = false,
  id,
  kind = "control",
  labelBehavior = "focus",
  variant = "default",
  children,
  className,
}: FieldProps): React.ReactElement {
  "use memo";
  const generated = useId().replace(/:/g, "");
  const controlId = id ?? `field-${generated}`;
  const labelId = `${controlId}-label`;
  const descriptionId = description ? `${controlId}-description` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ") || undefined;
  const context: FieldRenderContext = {
    controlId,
    labelId,
    descriptionId,
    errorId,
    describedBy,
    controlProps: {
      id: controlId,
      "aria-labelledby": labelId,
      "aria-describedby": describedBy,
      "aria-invalid": error ? true : undefined,
      required: required || undefined,
    },
  };
  if (kind === "group")
    return (
      <fieldset
        data-dv-animation={animation}
        className={cx(styles.field, styles.group, styles[variant], className)}
        aria-describedby={describedBy}
      >
        <legend data-dv-animation={animation} className={styles.label} id={labelId}>
          {label}
        </legend>
        {description && descriptionPlacement === "before" ? (
          <div data-dv-animation={animation} id={descriptionId} className={styles.description}>
            {description}
          </div>
        ) : null}
        {typeof children === "function" ? children(context) : children}
        {description && descriptionPlacement === "after" ? (
          <div data-dv-animation={animation} id={descriptionId} className={styles.description}>
            {description}
          </div>
        ) : null}
        {error ? (
          <div data-dv-animation={animation} id={errorId} className={styles.error} role="alert">
            {error}
          </div>
        ) : null}
      </fieldset>
    );
  return (
    <div data-dv-animation={animation} className={cx(styles.field, styles[variant], className)}>
      {labelBehavior === "caption" ? (
        <span id={labelId} className={styles.label}>
          {label}
          {required ? (
            <span className={styles.required} aria-hidden="true">
              {" "}
              *
            </span>
          ) : null}
        </span>
      ) : (
        <label className={styles.label} id={labelId} htmlFor={controlId}>
          {label}
          {required ? (
            <span className={styles.required} aria-hidden="true">
              {" "}
              *
            </span>
          ) : null}
        </label>
      )}
      {description && descriptionPlacement === "before" ? (
        <div data-dv-animation={animation} id={descriptionId} className={styles.description}>
          {description}
        </div>
      ) : null}
      {typeof children === "function" ? children(context) : children}
      {description && descriptionPlacement === "after" ? (
        <div data-dv-animation={animation} id={descriptionId} className={styles.description}>
          {description}
        </div>
      ) : null}
      {error ? (
        <div data-dv-animation={animation} id={errorId} className={styles.error} role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}

export type { FieldProps, FieldRenderContext } from "components/Field/Field.d";
