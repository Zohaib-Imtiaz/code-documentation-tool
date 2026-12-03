import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { ProgressProps } from "components/Progress/Progress.d";
import structureStyles from "components/Progress/Progress.module.css";
import { cx } from "components/shared/types";

const styles = bindMotionStyles("Progress", structureStyles, motionStyles);

/** Renders Progress using its typed props and shared theme/component contracts; exposes progressbar semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ProgressProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Progress({
  animation = "default",
  value = 0,
  min = 0,
  max = 100,
  label,
  labelOverflow = "wrap",
  indeterminate = false,
  className,
}: ProgressProps): React.ReactElement {
  "use memo";
  const percentage = indeterminate
    ? undefined
    : Math.max(0, Math.min(100, ((value - min) / Math.max(1, max - min)) * 100));
  return (
    <div
      data-dv-animation={animation}
      data-label-overflow={labelOverflow}
      className={cx(styles.root, className)}
    >
      <div data-dv-animation={animation} className={styles.meta}>
        <span
          className={cx(styles.label, labelOverflow === "ellipsis" && styles.ellipsis)}
          title={labelOverflow === "ellipsis" ? label : undefined}
        >
          {label}
        </span>
        {percentage !== undefined ? (
          <span className={styles.percentage}>{Math.round(percentage)}%</span>
        ) : null}
      </div>
      <div
        data-dv-animation={animation}
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={indeterminate ? undefined : min}
        aria-valuemax={indeterminate ? undefined : max}
        aria-valuenow={indeterminate ? undefined : value}
      >
        <div
          data-dv-animation={animation}
          className={cx(styles.bar, indeterminate && styles.indeterminate)}
          style={percentage === undefined ? undefined : { width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export type { ProgressProps } from "components/Progress/Progress.d";
