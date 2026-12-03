export interface DismissLayer {
  id: symbol;
  parent: symbol | null;
  root: HTMLElement;
  surface: HTMLElement;
  modal?: boolean;
  onEscape: () => void;
  onOutside?: () => void;
}
