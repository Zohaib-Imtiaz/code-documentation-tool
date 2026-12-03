import type { SaveVersionInput } from "features/Header/Header.d";

export interface SaveVersionDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: SaveVersionInput) => void | Promise<void>;
}
