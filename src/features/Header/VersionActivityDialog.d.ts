import type { HeaderVersionSnapshot } from "features/Header/Header.d";

export interface VersionActivityDialogProps {
  open: boolean;
  version: HeaderVersionSnapshot | null;
  onClose: () => void;
}
