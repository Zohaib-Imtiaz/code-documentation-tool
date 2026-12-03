import type { CustomIconPackManifest } from "core/IconTheme/custom-icon-packs";

import type { DirectoryCopyProgress } from "filesystem/browser-filesystem";

export type DirectoryWithValues = FileSystemDirectoryHandle & {
  values(): AsyncIterableIterator<FileSystemFileHandle | FileSystemDirectoryHandle>;
};

export interface CustomIconPackSummary extends CustomIconPackManifest {
  label: string;
}

export interface SaveCustomIconPackInput {
  nickname: string;
  mappingFile: File;
  assetDirectory: FileSystemDirectoryHandle | null;
  signal?: AbortSignal;
  onProgress?: (progress: CustomIconPackProgress) => void;
  /** A completed pack remains available, but is not automatically applied when its owner has switched users or selected another icon theme. */
  shouldActivate?: () => boolean;
}

export type CustomIconPackProgress =
  | { phase: "preparing" }
  | { phase: "scanning" }
  | { phase: "activating" }
  | { phase: "copying"; copy: DirectoryCopyProgress };

export interface IconActivationOptions {
  source?: "selection" | "restore" | "copy";
}
