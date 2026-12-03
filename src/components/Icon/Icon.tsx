import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { iconRegistry } from "components/Icon/icon-registry";
import type { IconProps } from "components/Icon/Icon.d";
import structureStyles from "components/Icon/Icon.module.css";

const styles = bindMotionStyles("Icon", structureStyles, motionStyles);

/** Renders Icon using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed IconProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on name; source.kind === "path"; source.kind === "image".
 */
export default function Icon({
  animation = "default",
  source,
  name,
  size = 18,
  decorative = true,
  label,
  color,
  strokeWidth = 2,
  className = "",
}: IconProps): React.ReactElement {
  "use memo";
  const labelProps = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": label };
  const classes = `${styles.icon} ${className}`;
  if (name) {
    const Glyph = iconRegistry[name];
    return (
      <Glyph
        data-dv-animation={animation}
        className={classes}
        size={size}
        color={color}
        strokeWidth={strokeWidth}
        focusable="false"
        {...labelProps}
      />
    );
  }
  if (source.kind === "path")
    return (
      <svg
        data-dv-animation={animation}
        className={classes}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={color ?? "currentColor"}
        focusable="false"
        {...labelProps}
      >
        <path d={source.value} />
      </svg>
    );
  if (source.kind === "image") {
    return (
      <img
        data-dv-animation={animation}
        className={`${styles.icon} ${className}`}
        src={source.src}
        alt={decorative ? "" : source.alt}
        width={size}
        height={size}
        {...labelProps}
      />
    );
  }
  return (
    <span
      data-dv-animation={animation}
      className={`${styles.icon} ${styles.textIcon} ${className}`}
      style={{ width: size, height: size, color }}
      {...labelProps}
    >
      {source.value}
    </span>
  );
}

export type { IconProps, IconSource } from "components/Icon/Icon.d";
