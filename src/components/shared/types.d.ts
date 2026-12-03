export type Placement =
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"
  | "top-left"
  | "top-center"
  | "top-right"
  | "left-center"
  | "right-center";

export type ControlSize = "compact" | "default" | "comfortable";

export interface SelectOption<T> {
  value: T;
  label: string;
  color?: string;
  disabled?: boolean;
  description?: string;
}

export interface RenderOptionState<T> {
  option: SelectOption<T>;
  active: boolean;
  selected: boolean;
  disabled: boolean;
}
