import type { ReactNode } from "react";

export interface EventLogEntry {
  timestamp: string;
  user: string;
  message: string;
}

export interface DemoCardProps {
  id: string;
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
}

export interface PlaygroundSectionProps {
  appendLog: (message: string) => void;
  log: EventLogEntry[];
}
