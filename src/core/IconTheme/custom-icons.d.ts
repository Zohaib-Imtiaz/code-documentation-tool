export interface CustomIconMap {
  folderClosed?: string;
  folderOpen?: string;
  folder?: string;
  folderExpanded?: string;
  defaultFile?: string;
  file?: string;
  fileNames?: Record<string, string>;
  ext?: Record<string, string>;
  folderNames?: Record<string, string>;
  folderNamesExpanded?: Record<string, string>;
  [key: string]: string | Record<string, string> | undefined;
}
