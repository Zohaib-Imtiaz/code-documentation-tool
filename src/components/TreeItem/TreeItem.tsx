import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import Icon from "components/Icon/Icon";
import { cx } from "components/shared/types";
import type { TreeItemProps } from "components/TreeItem/TreeItem.d";
import structureStyles from "components/TreeItem/TreeItem.module.css";

const styles = bindMotionStyles("TreeItem", structureStyles, motionStyles);

/** Renders one shared treeitem with sibling position, level, selection and expansion semantics. Fixed disclosure/icon slots cannot shrink; the label ellipsizes and deep rows retain a minimum width for horizontal scrolling.
 * @param props Typed TreeItemProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function TreeItem({
  animation = "default",
  id,
  label,
  level,
  position,
  setSize,
  selected = false,
  focused = false,
  disabled = false,
  expanded,
  density = "default",
  nodePath,
  children,
  icon,
  onIconClick,
  metadata,
  onSelect,
  onToggle,
}: TreeItemProps): React.ReactElement {
  /** Returns pointer activation to the persistent tree container so arrow navigation remains available after selection or disclosure.
   * @param element Typed element input.
   * @returns No return value; applies the described interaction or side effect.
   */
  const focusTree = (element: HTMLElement): void => {
    element.closest<HTMLElement>('[role="tree"]')?.focus({ preventScroll: true });
  };
  return (
    <div
      data-dv-animation={animation}
      id={id}
      role="treeitem"
      aria-label={label}
      aria-level={level}
      aria-posinset={position}
      aria-setsize={setSize}
      aria-selected={selected}
      aria-expanded={expanded}
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      data-tree-item="true"
      data-node-path={nodePath}
      data-tree-active={focused ? "true" : undefined}
      className={cx(
        styles.item,
        styles[density],
        selected && styles.selected,
        focused && styles.focused,
        disabled && styles.disabled,
      )}
      style={{
        paddingInlineStart: `${8 + (level - 1) * 18}px`,
        minWidth: `${136 + (level - 1) * 18}px`,
      }}
      onClick={
        /** Runs the onClick event/render callback; delegates to event.stopPropagation, onSelect, focusTree. Inputs: event. Returns: void; effect only. Guards: !disabled. */ (
          event,
        ) => {
          if (!disabled) {
            event.stopPropagation();
            onSelect();
            focusTree(event.currentTarget);
          }
        }
      }
    >
      <span
        data-dv-animation={animation}
        className={styles.arrow}
        aria-hidden="true"
        onClick={
          /** Runs the onClick event/render callback; delegates to event.stopPropagation, onToggle, focusTree. Inputs: event. Returns: void; effect only. Guards: !disabled && onToggle. */ (
            event,
          ) => {
            event.stopPropagation();
            if (!disabled && onToggle) {
              onToggle();
              focusTree(event.currentTarget);
            }
          }
        }
      >
        {expanded !== undefined ? (
          <Icon name={expanded ? "chevron-down" : "chevron-right"} size={12} />
        ) : null}
      </span>
      <span data-dv-animation={animation} className={styles.content}>
        {icon ? (
          <span
            data-dv-animation={animation}
            className={styles.icon}
            aria-hidden="true"
            onClick={
              /** Routes an optional icon action through the shared row and restores tree keyboard focus; ordinary icons bubble into selection. Inputs: event. Returns: void; effect only. */ (
                event,
              ) => {
                if (!disabled && onIconClick) {
                  event.stopPropagation();
                  onIconClick();
                  focusTree(event.currentTarget);
                }
              }
            }
          >
            {icon}
          </span>
        ) : null}
        <span data-dv-animation={animation} className={styles.label}>
          {children}
        </span>
      </span>
      {metadata ? (
        <span data-dv-animation={animation} className={styles.meta}>
          {metadata}
        </span>
      ) : null}
    </div>
  );
}
export type { TreeItemProps } from "components/TreeItem/TreeItem.d";
