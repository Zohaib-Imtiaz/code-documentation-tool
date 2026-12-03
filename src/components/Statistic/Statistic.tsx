import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { cx } from "components/shared/types";
import type { StatisticProps } from "components/Statistic/Statistic.d";
import structureStyles from "components/Statistic/Statistic.module.css";
import type { CSSProperties } from "react";

const styles = bindMotionStyles("Statistic", structureStyles, motionStyles);

/** Renders Statistic using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed StatisticProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Statistic({
  animation = "default",
  value,
  label,
  tone = "neutral",
  size = "default",
  color,
  className,
  style,
  ...props
}: StatisticProps): React.ReactElement {
  "use memo";
  const customStyle = color
    ? ({ ...style, "--dv-statistic-accent": color } as CSSProperties)
    : style;
  return (
    <div
      data-dv-animation={animation}
      {...props}
      style={customStyle}
      className={cx(
        styles.statistic,
        styles[tone],
        styles[size],
        color && styles.custom,
        className,
      )}
    >
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export type { StatisticProps } from "components/Statistic/Statistic.d";
