import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { AvatarProps } from "components/Avatar/Avatar.d";
import structureStyles from "components/Avatar/Avatar.module.css";
import { cx } from "components/shared/types";
import { useState } from "react";

const styles = bindMotionStyles("Avatar", structureStyles, motionStyles);

/** Implements initials within components/Avatar/Avatar; produces name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "?".
 * @param name Typed name input.
 * @returns string produced by the described calculation or render.
 */
function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(
        /** Runs the name.trim().split(/\s+/).slice(0, 2).map; produces part[0]?.toUpperCase() ?? "". Inputs: part. Returns: string. */ (
          part,
        ) => part[0]?.toUpperCase() ?? "",
      )
      .join("") || "?"
  );
}

/** Renders AvatarImage using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed { name: string; src: string } fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
function AvatarImage({ name, src }: { name: string; src: string }): React.ReactElement {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span aria-hidden="true">{initials(name)}</span>
  ) : (
    <img
      src={src}
      alt=""
      onError={
        /** Handles onError for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
          setFailed(true)
      }
    />
  );
}

/** Renders Avatar using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed AvatarProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Avatar({
  animation = "default",
  name,
  src,
  size = "default",
  decorative = false,
  className,
}: AvatarProps): React.ReactElement {
  return (
    <span
      data-dv-animation={animation}
      className={cx(styles.avatar, styles[size], className)}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
    >
      {src ? (
        <AvatarImage key={src} name={name} src={src} />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  );
}

export type { AvatarProps } from "components/Avatar/Avatar.d";
