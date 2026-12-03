import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { ColorInputProps } from "components/ColorInput/ColorInput.d";
import structureStyles from "components/ColorInput/ColorInput.module.css";
import { cx } from "components/shared/types";

const styles = bindMotionStyles("ColorInput", structureStyles, motionStyles);

/** Renders ColorInput using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ColorInputProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function ColorInput({
  animation = "default",
  className,
  ref,
  size = "default",
  block = false,
  ...props
}: ColorInputProps): React.ReactElement {
  "use memo";
  return (
    <input
      data-dv-animation={animation}
      {...props}
      ref={ref}
      type="color"
      className={cx(styles.input, styles[`size-${size}`], block && styles.block, className)}
    />
  );
}

export type { ColorInputProps } from "components/ColorInput/ColorInput.d";
