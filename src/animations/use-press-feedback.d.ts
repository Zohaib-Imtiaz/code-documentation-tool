import type { FocusEventHandler, KeyboardEventHandler } from "react";

export interface PressFeedbackOptions<T extends HTMLElement> {
  enabled: boolean;
  onKeyDown?: KeyboardEventHandler<T>;
  onKeyUp?: KeyboardEventHandler<T>;
  onBlur?: FocusEventHandler<T>;
}

export interface PressFeedbackHandlers<T extends HTMLElement> {
  "data-key-pressed"?: true;
  onKeyDown: KeyboardEventHandler<T>;
  onKeyUp: KeyboardEventHandler<T>;
  onBlur: FocusEventHandler<T>;
}
