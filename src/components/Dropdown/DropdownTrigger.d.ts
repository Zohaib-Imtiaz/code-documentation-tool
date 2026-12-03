import type { SharedButtonProps } from "components/Button/Button.d";

/** A labelled dropdown trigger reuses Button appearance; the popup owns reveal motion and loading feedback. */
export interface DropdownTriggerProps extends Omit<
  SharedButtonProps,
  | "animation"
  | "endIcon"
  | "loading"
  | "loadingLabel"
  | "aria-haspopup"
  | "aria-expanded"
  | "aria-controls"
> {
  animation?: "none" | "feedback";
  open: boolean;
  popupRole?: "menu" | "dialog" | "listbox";
  controls?: string;
}
