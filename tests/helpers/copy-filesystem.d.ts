import type { Page } from "@playwright/test";
export interface CopyFixtureFile {
  content: string;
  onWrite?: () => Promise<void>;
}
export interface CopyFixtureDirectory {
  files: Map<string, CopyFixtureFile>;
  directories: Map<string, CopyFixtureDirectory>;
  directory: (name: string) => CopyFixtureDirectory;
  file: (name: string, content: string) => CopyFixtureFile;
}
declare global {
  interface Window {
    __copyFixtureRelease: () => void;
    __copyFixtureRoot: CopyFixtureDirectory;
  }
}
export interface CopyFilesystemOptions {
  savedProfile?: boolean;
}
export type CopyFilesystemPage = Page;
