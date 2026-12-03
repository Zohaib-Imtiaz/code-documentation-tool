export function directory(name: string): unknown;
export function deferred(): {
  promise: Promise<unknown>;
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
};
export function flush(): Promise<void>;
export function browserEnvironment(): unknown;
export function tree(name?: string): unknown;
export const configuration: unknown;
export function snapshot(versionLabel?: string, root?: unknown): unknown;
export function legacySnapshot(versionLabel?: string, root?: unknown): unknown;
export function versionDirectory(labels?: string[]): unknown;
