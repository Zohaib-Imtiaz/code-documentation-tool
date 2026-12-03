import Icon from "components/Icon/Icon";
import type { WorkspaceIconProps } from "components/Icon/WorkspaceIcon.d";
import styles from "components/Icon/WorkspaceIcon.module.css";
import { resolveWorkspaceIcon } from "core/IconTheme/IconTheme";

/** Renders WorkspaceIcon using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed WorkspaceIconProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on icon.kind === "named"; icon.kind === "image".
 */
export default function WorkspaceIcon({
  animation = "default",
  node,
  expanded = false,
  theme = "lucide",
  customMap,
  size = 16,
}: WorkspaceIconProps): React.ReactElement {
  const icon = resolveWorkspaceIcon(theme, node, expanded, customMap);
  if (icon.kind === "named")
    return (
      <Icon
        animation={animation}
        className={styles.icon}
        name={icon.value}
        color={icon.color}
        strokeWidth={icon.strokeWidth}
        size={size}
      />
    );
  if (icon.kind === "image")
    return (
      <Icon
        animation={animation}
        className={styles.icon}
        source={{ kind: "image", src: icon.value, alt: "" }}
        size={size}
      />
    );
  return (
    <Icon
      animation={animation}
      className={styles.icon}
      source={{ kind: icon.kind, value: icon.value }}
      color={icon.color}
      size={size}
    />
  );
}
