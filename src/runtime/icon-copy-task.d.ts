import type { SaveCustomIconPackInput } from "runtime/custom-icon-runtime.d";
export interface IconCopyOwner {
  userId: string;
  iconTheme: string;
  packId: string;
}
export interface IconCopyTaskDependencies {
  copy: (input: SaveCustomIconPackInput) => Promise<string>;
  /** Separate explicit activation; copying does not apply preferences. */
  activate: (packId: string) => Promise<void>;
  getRevision: () => number;
  getOwner: () => IconCopyOwner;
  closeDialog: () => void;
  openDialog: () => void;
  /** Optional binding notifications for prompt cancellation when the connected workspace changes. */
  subscribeContext?: (listener: () => void) => () => void;
}
