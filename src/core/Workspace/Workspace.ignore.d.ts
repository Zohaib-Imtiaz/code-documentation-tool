export interface WorkspaceIgnoreRule {
  source: string;
  negative: boolean;
  directoryOnly: boolean;
  anchored: boolean;
  matcher: RegExp;
}
