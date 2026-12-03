import type { RevealAnimation } from "animations/motion.d";
import type { ReactNode, Ref } from "react";

import type { DismissReason } from "components/Popover/Popover";

import type {
  ControlSize,
  Placement,
  RenderOptionState,
  SelectOption,
} from "components/shared/types";

export interface SelectCommonProps<T> {
  /** Styles the built-in option label without changing its semantic importance. Custom renderOption content owns its typography. */
  optionTypography?: "normal" | "bold" | "italic";
  /** Selects central component motion; none disables motion without disabling interaction. */
  animation?: RevealAnimation;
  id?: string;
  options: readonly SelectOption<T>[];
  getOptionKey?: (value: T) => string;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Maximum option-list height in pixels; shorter lists keep their natural height. */
  maxDropdownHeight?: number;
  placement?: Placement;
  size?: ControlSize;
  width?: "fill" | "content";
  disabled?: boolean;
  required?: boolean;
  name?: string;
  placeholder?: string;
  closeOnSelect?: boolean;
  filterOption?: (option: SelectOption<T>, query: string) => boolean;
  renderOption?: (state: RenderOptionState<T>) => ReactNode;
  label?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  onOpenChange?: (open: boolean, reason: DismissReason | "trigger") => void;
}

export type SingleSelectProps<T> = SelectCommonProps<T> & {
  mode?: "single";
  value?: T | null;
  defaultValue?: T | null;
  onValueChange?: (value: T | null) => void;
};

export type MultiSelectProps<T> = SelectCommonProps<T> & {
  mode: "multiple";
  value?: readonly T[];
  defaultValue?: readonly T[];
  onValueChange?: (value: readonly T[]) => void;
};

export type SelectProps<T> = SingleSelectProps<T> | MultiSelectProps<T>;
