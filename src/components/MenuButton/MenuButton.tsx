import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import DropdownTrigger from "components/Dropdown/DropdownTrigger";
import type { MenuButtonProps, MenuItem } from "components/MenuButton/MenuButton.d";
import structureStyles from "components/MenuButton/MenuButton.module.css";
import Popover, { type DismissReason } from "components/Popover/Popover";
import { moveFocusOutsidePopup, restoreFocus } from "components/shared/focus";
import { findTypeaheadIndex, updateTypeahead } from "components/shared/typeahead";
import { cx } from "components/shared/types";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("MenuButton", structureStyles, motionStyles);

/** Finds the next enabled option/item with bounded wraparound search; returns -1 when no enabled target exists.
 * @param items Ordered consumer items; their identity and order determine rendered or navigation positions.
 * @param start Typed start input.
 * @param direction Typed direction input.
 * @returns number produced by the described calculation or render.
 * @remarks Branches on !items.length; !items[index]?.disabled. Assignments: step.
 */
function nextEnabled(items: readonly MenuItem[], start: number, direction: 1 | -1): number {
  if (!items.length) return -1;
  for (let step = 0; step < items.length; step += 1) {
    const index = (start + step * direction + items.length * 2) % items.length;
    if (!items[index]?.disabled) return index;
  }
  return -1;
}

/** Renders MenuButton using its typed props and shared theme/component contracts; exposes menu, menuitem semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed MenuButtonProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function MenuButton({
  animation = "default",
  label,
  startIcon,
  items,
  disabled = false,
  className,
  variant = "default",
  size = "default",
  placement = "bottom-left",
}: MenuButtonProps): React.ReactElement {
  const { t } = useTranslation();

  const menuId = `menu-${useId().replace(/:/g, "")}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ query: "", time: 0 });
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  useEffect(
    /** Runs the lifecycle effect; completes the local control-flow step. No arguments. Returns: void; effect only. Guards: disabled. */ () => {
      if (disabled) setOpen(false);
    },
    [disabled],
  );
  useEffect(
    /** Runs the lifecycle effect; produces () => cancelAnimationFrame(frame). No arguments. Returns: (() => void) | undefined. Guards: !open. */ () => {
      if (!open) return;
      const index =
        activeIndex >= 0 && items[activeIndex] && !items[activeIndex]?.disabled
          ? activeIndex
          : nextEnabled(items, 0, 1);
      setActiveIndex(index);
      const frame = requestAnimationFrame(
        /** Runs the requestAnimationFrame callback; produces itemRefs.current[index]?.focus(). No arguments. Returns: void | undefined. */ () =>
          itemRefs.current[index]?.focus(),
      );
      return /** Runs the returned cleanup/subscription callback; produces cancelAnimationFrame(frame). No arguments. Returns: void; effect only. */ () =>
        cancelAnimationFrame(frame);
    },
    [activeIndex, items, open],
  );

  /** Implements close within components/MenuButton/MenuButton; delegates to restoreFocus.
   * @param next Typed next input.
   * @param reason Typed reason input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !next && (reason === "escape" || reason === "programmatic").
   */
  const close = (next: boolean, reason: DismissReason): void => {
    setOpen(next);
    if (!next && (reason === "escape" || reason === "programmatic"))
      restoreFocus(triggerRef.current);
  };

  /** Handles trigger opening, option navigation and activation keys without interfering with modified or unrelated input.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on disabled; event.key === "ArrowDown" || event.key === "Enter" || event.key === " "; event.key === "ArrowUp".
   */
  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setActiveIndex(nextEnabled(items, 0, 1));
      setOpen(true);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(nextEnabled(items, items.length - 1, -1));
      setOpen(true);
    }
  };

  /** Implements onMenuKeyDown within components/MenuButton/MenuButton; delegates to event.preventDefault, nextEnabled, requestAnimationFrame, moveFocusOutsidePopup, /\S/.test.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on event.key === "ArrowDown" || event.key === "ArrowUp"; event.key === "Home" || event.key === "End"; event.key === "Tab".
   */
  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = nextEnabled(
        items,
        activeIndex + (event.key === "ArrowDown" ? 1 : -1),
        event.key === "ArrowDown" ? 1 : -1,
      );
      setActiveIndex(next);
      requestAnimationFrame(
        /** Runs the requestAnimationFrame callback; produces itemRefs.current[next]?.focus(). No arguments. Returns: void | undefined. */ () =>
          itemRefs.current[next]?.focus(),
      );
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const next =
        event.key === "Home" ? nextEnabled(items, 0, 1) : nextEnabled(items, items.length - 1, -1);
      setActiveIndex(next);
      requestAnimationFrame(
        /** Runs the requestAnimationFrame callback; produces itemRefs.current[next]?.focus(). No arguments. Returns: void | undefined. */ () =>
          itemRefs.current[next]?.focus(),
      );
    } else if (event.key === "Tab") {
      if (moveFocusOutsidePopup(triggerRef.current, menuRef.current, event.shiftKey))
        event.preventDefault();
      setOpen(false);
    } else if (
      event.key.length === 1 &&
      /\S/.test(event.key) &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const query = updateTypeahead(typeahead.current, event.key, Date.now());
      const found = findTypeaheadIndex(
        items.map(
          /** Runs the items.map; produces item.disabled ? "" : item.label. Inputs: item. Returns: string. */ (
            item,
          ) => (item.disabled ? "" : item.label),
        ),
        activeIndex,
        query,
      );
      if (found >= 0) {
        event.preventDefault();
        setActiveIndex(found);
        requestAnimationFrame(
          /** Runs the requestAnimationFrame callback; produces itemRefs.current[found]?.focus(). No arguments. Returns: void | undefined. */ () =>
            itemRefs.current[found]?.focus(),
        );
      }
    }
  };
  const trigger = (
    <DropdownTrigger
      ref={triggerRef}
      variant={variant}
      size={size}
      disabled={disabled}
      startIcon={startIcon}
      open={open}
      controls={menuId}
      onKeyDown={onTriggerKeyDown}
      onClick={
        /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
          setOpen(
            /** Computes the next Open state from !value; preserves unchanged fields through the returned value. Inputs: value. Returns: boolean. */ (
              value,
            ) => !value,
          )
      }
    >
      {label}
    </DropdownTrigger>
  );
  return (
    <Popover
      animation={animation}
      open={open}
      onOpenChange={close}
      trigger={trigger}
      className={styles.popup}
      placement={placement}
    >
      <div
        data-dv-animation={animation}
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label={typeof label === "string" ? label : t("ui.actions")}
        onKeyDown={onMenuKeyDown}
        className={cx(styles.menu, className)}
      >
        {items.map(
          /** Runs the items.map; produces <button key={item.id} ref={(node) => { itemRefs.current[index] = node; }} type="button" role="menuitem" disabled={item.disabled} tabIndex={index === activeInde…. Inputs: item, index. Returns: Element. */ (
            item,
            index,
          ) => (
            <button
              data-dv-animation={animation}
              key={item.id}
              data-press-feedback={animation !== "none" && !item.disabled}
              ref={
                /** Handles ref for the owning control through the supplied state/callback contract. Inputs: node. Returns: void; effect only. Updates: itemRefs.current[index]. */ (
                  node,
                ) => {
                  itemRefs.current[index] = node;
                }
              }
              type="button"
              role="menuitem"
              disabled={item.disabled}
              tabIndex={index === activeIndex ? 0 : -1}
              aria-disabled={item.disabled || undefined}
              className={cx(styles.item, item.danger && styles.danger)}
              onFocus={
                /** Handles onFocus for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                  setActiveIndex(index)
              }
              onClick={
                /** Activates one enabled item after native release and closes its menu. No arguments. Returns: void. */ () => {
                  if (!item.disabled) {
                    item.onSelect();
                    close(false, "programmatic");
                  }
                }
              }
            >
              <span data-press-surface="true" className={styles.pressContent}>
                {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
                {item.label}
              </span>
            </button>
          ),
        )}
      </div>
    </Popover>
  );
}

export type { MenuButtonProps, MenuItem } from "components/MenuButton/MenuButton.d";
