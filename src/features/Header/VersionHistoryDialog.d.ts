import type { HeaderFeatureSnapshot } from "features/Header/Header.d";

export interface VersionHistoryDialogProps {
  open: boolean;
  snapshot: HeaderFeatureSnapshot;
  onClose: () => void;
  onLoadVersion: (index: number) => void | Promise<void>;
}
