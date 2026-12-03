import Button from "components/Button/Button";
import type { DropdownTriggerProps } from "components/Dropdown/DropdownTrigger.d";
import Icon from "components/Icon/Icon";

/** Renders the common labelled trigger for menus and dropdown panels through the shared Button.
 * @param props Button appearance, native events/ref and the controlled popup state.
 * @returns A native button with a trailing chevron and the matching expanded/controls semantics.
 * @remarks This component does not own visibility, focus routing, loading or popup animation. Press scaling is intentionally unavailable; activation reveals the popup instead.
 */
export default function DropdownTrigger({
  open,
  popupRole = "menu",
  controls,
  animation = "none",
  children,
  ...buttonProps
}: DropdownTriggerProps): React.ReactElement {
  return (
    <Button
      {...buttonProps}
      animation={animation}
      endIcon={<Icon name="chevron-down" size={14} animation="none" />}
      aria-haspopup={popupRole}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
    >
      {children}
    </Button>
  );
}

export type { DropdownTriggerProps } from "components/Dropdown/DropdownTrigger.d";
