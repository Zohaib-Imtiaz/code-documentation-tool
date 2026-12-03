import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { cx } from "components/shared/types";
import type { TextAreaProps } from "components/TextArea/TextArea.d";
import structureStyles from "components/TextArea/TextArea.module.css";

const styles = bindMotionStyles("TextArea", structureStyles, motionStyles);

/** Renders TextArea using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed TextAreaProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function TextArea({
  animation = "default",
  size = "default",
  className,
  ref,
  ...props
}: TextAreaProps): React.ReactElement {
  "use memo";
  return (
    <textarea
      data-dv-animation={animation}
      {...props}
      ref={ref}
      className={cx(styles.textarea, styles[size], className)}
    />
  );
}

export type { TextAreaProps } from "components/TextArea/TextArea.d";
