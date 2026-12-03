import type { DropdownProps } from "components/Dropdown/Dropdown.d";
import styles from "components/Dropdown/Dropdown.module.css";
import Popover, { type DismissReason } from "components/Popover/Popover";
import { cx } from "components/shared/types";
import { useState } from "react";

/** Renders Dropdown using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DropdownProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Dropdown({
  animation = "default",
  trigger,
  children,
  open: controlledOpen,
  defaultOpen = false,
  placement,
  label,
  className,
  portal = false,
  size,
  padding,
  overflow,
  onOpenChange,
}: DropdownProps): React.ReactElement {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;

  /** Implements setOpen within components/Dropdown/Dropdown; delegates to onOpenChange.
   * @param next Typed next input.
   * @param reason Typed reason input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on controlledOpen === undefined.
   */
  const setOpen = (next: boolean, reason: DismissReason | "trigger"): void => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next, reason);
  };
  const triggerNode = trigger({
    open,
    /** Implements toggle within components/Dropdown/Dropdown; produces setOpen(!open, "trigger"). No arguments. Returns: void; effect only. */ toggle:
      () => setOpen(!open, "trigger"),
    /** Implements close within components/Dropdown/Dropdown; produces setOpen(false, "programmatic"). No arguments. Returns: void; effect only. */ close:
      () => setOpen(false, "programmatic"),
  });
  return (
    <Popover
      animation={animation}
      open={open}
      onOpenChange={setOpen}
      trigger={triggerNode}
      placement={placement}
      label={label}
      className={cx(styles.content, className)}
      portal={portal}
      size={size}
      padding={padding}
      overflow={overflow}
    >
      {children}
    </Popover>
  );
}

export type { DropdownProps, DropdownTriggerContext } from "components/Dropdown/Dropdown.d";
