import type { WorkspaceConnectionStatus } from "core/Workspace/Workspace.d";

/** Rejects model mutations while connection or onboarding is incomplete.
 * @param status Typed status input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on status === "connecting" || status === "onboarding".
 * @throws new Error("Complete or cancel workspace setup before changing or saving the worktree.")
 */
export function assertWorkspaceReady(status: WorkspaceConnectionStatus): void {
  if (status === "connecting" || status === "onboarding")
    throw new Error("Complete or cancel workspace setup before changing or saving the worktree.");
}

export type {
  WorkspaceConfiguration,
  WorkspaceConnectionStatus,
  WorkspaceOnboardingState,
  WorkspaceRescanDiff,
  WorkspaceRescanState,
  WorkspaceRule,
  WorkspaceScanSettings,
} from "core/Workspace/Workspace.d";
