import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { EmptyStateProps } from "components/EmptyState/EmptyState.d";
import structureStyles from "components/EmptyState/EmptyState.module.css";
import { cx } from "components/shared/types";
import { useId } from "react";

const styles = bindMotionStyles("EmptyState", structureStyles, motionStyles);

/** Renders EmptyState using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed EmptyStateProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function EmptyState({
  animation = "default",
  title,
  description,
  icon,
  actions,
  size = "default",
  className,
}: EmptyStateProps): React.ReactElement {
  "use memo";
  const titleId = useId();
  return (
    <section
      data-dv-animation={animation}
      className={cx(styles.empty, styles[size], className)}
      aria-labelledby={titleId}
    >
      {icon ? (
        <div data-dv-animation={animation} className={styles.icon} aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <h2 id={titleId}>{title}</h2>
      {description ? <p>{description}</p> : null}
      {actions ? (
        <div data-dv-animation={animation} className={styles.actions}>
          {actions}
        </div>
      ) : null}
    </section>
  );
}

export type { EmptyStateProps } from "components/EmptyState/EmptyState.d";
