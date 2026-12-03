import type { ApplicationState } from "state/application-store";

export interface ConnectionBackup {
  state: ApplicationState;
  root: FileSystemDirectoryHandle | null;
  versions: FileSystemDirectoryHandle | null;
  watching: boolean;
}
