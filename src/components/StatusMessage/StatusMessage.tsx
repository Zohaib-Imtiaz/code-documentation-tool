import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { cx } from "components/shared/types";
import type { StatusMessageProps } from "components/StatusMessage/StatusMessage.d";
import structureStyles from "components/StatusMessage/StatusMessage.module.css";

const styles = bindMotionStyles("StatusMessage", structureStyles, motionStyles);

/** Renders StatusMessage using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed StatusMessageProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function StatusMessage({
  animation = "default",
  tone = "info",
  title,
  live = "off",
  className,
  children,
  ...props
}: StatusMessageProps): React.ReactElement {
  "use memo";
  return (
    <div
      data-dv-animation={animation}
      {...props}
      className={cx(styles.message, styles[tone], className)}
      role={live === "assertive" ? "alert" : live === "polite" ? "status" : undefined}
      aria-live={live === "off" ? undefined : live}
    >
      {title ? <strong>{title}</strong> : null}
      <span>{children}</span>
    </div>
  );
}

export type {
  StatusMessageProps,
  StatusMessageTone,
} from "components/StatusMessage/StatusMessage.d";
