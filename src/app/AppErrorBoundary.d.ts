import type { ReactNode } from "react";

export interface AppErrorBoundaryProps {
  children: ReactNode;
  scope: string;
}

export interface AppErrorBoundaryState {
  error: Error | null;
}
