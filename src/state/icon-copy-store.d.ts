import type { CustomIconPackProgress } from "runtime/custom-icon-runtime.d";
export interface IconCopyTaskState {
  readonly id: number;
  readonly label: string;
  readonly status: "running" | "ready" | "activating" | "activation-error" | "error" | "cancelled";
  /** Ready copied pack retained until explicit activation or Later. */
  readonly packId?: string;
  readonly progress: CustomIconPackProgress;
  readonly minimized: boolean;
  readonly cancelRequested: boolean;
  readonly message: string;
}
