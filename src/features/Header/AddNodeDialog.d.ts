import type { AddNodeInput, HeaderFeatureSnapshot } from "features/Header/Header.d";

export interface AddNodeDialogProps {
  open: boolean;
  snapshot: HeaderFeatureSnapshot;
  preferredTargetPath?: string | null;
  onClose: () => void;
  onSubmit: (input: AddNodeInput) => void | Promise<void>;
}
