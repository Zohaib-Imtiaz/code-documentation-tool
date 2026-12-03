import type { IconName } from "shared/icons/icon-names.d";
import type { DirectoryNodeView } from "state/application-store";

export interface DetailsSelectOption {
  value: string;
  label: string;
  color?: string;
}

export interface DetailsSnapshot {
  node: DirectoryNodeView | null;
  hasWorkspace: boolean;
  hasDisk: boolean;
  isRoot: boolean;
  layers: DetailsSelectOption[];
  contentTags: DetailsSelectOption[];
  descriptionWarning?: string;
  purposeWarning?: string;
}

export interface DetailsDraft {
  name: string;
  layer: string;
  contentTags: readonly string[];
  description: string;
  purpose: string;
}

export type DetailsFilePreview =
  | { kind: "none" }
  | { kind: "image"; url: string; name: string }
  | { kind: "text"; text: string }
  | { kind: "empty" }
  | { kind: "unsupported"; icon: IconName; title: string; message: string }
  | { kind: "error"; message: string };

export interface DetailsCommands {
  getSnapshot: () => DetailsSnapshot;
  getFilePreview: (path: string) => Promise<DetailsFilePreview>;
  releaseFilePreview: () => void;
  save: (draft: DetailsDraft) => void | Promise<void>;
  deleteSelected: () => void | Promise<void>;
  copySelectedPath: () => void | Promise<void>;
  downloadSelectedFile: () => void | Promise<void>;
  focusSelectedFolder: () => void;
  openAddNode: () => void;
  selectNode: (path: string) => void;
}

export interface DetailsProps {
  commands?: DetailsCommands;
  onConnectWorkspace?: () => void;
  onLoadSampleProject?: () => void;
}
