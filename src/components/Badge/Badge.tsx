import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { BadgeProps } from "components/Badge/Badge.d";
import structureStyles from "components/Badge/Badge.module.css";
import { cx } from "components/shared/types";
import type { CSSProperties } from "react";
import { badgeTextColor } from "shared/colors/contrast";

const styles = bindMotionStyles("Badge", structureStyles, motionStyles);

/** Renders Badge using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed BadgeProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Badge({
  animation = "default",
  tone = "neutral",
  size = "default",
  color,
  truncate = false,
  className,
  children,
  style,
  ...props
}: BadgeProps): React.ReactElement {
  "use memo";
  const customStyle = color
    ? ({
        ...style,
        "--dv-badge-color": color,
        "--dv-badge-text": badgeTextColor(color),
      } as CSSProperties)
    : style;
  return (
    <span
      data-dv-animation={animation}
      {...props}
      style={customStyle}
      className={cx(
        styles.badge,
        styles[tone],
        styles[size],
        color && styles.custom,
        truncate && styles.truncate,
        className,
      )}
    >
      {children}
    </span>
  );
}

export type { BadgeProps, BadgeTone } from "components/Badge/Badge.d";
