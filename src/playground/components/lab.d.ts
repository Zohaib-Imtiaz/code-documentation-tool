import type { ReactNode } from "react";

export type LabValue = string | number | boolean;
export type LabValues = Record<string, LabValue>;
export type LabControl = { key: string; label: string; initial: LabValue } & (
  | { kind: "choice"; choices: readonly string[] }
  | { kind: "boolean" }
  | { kind: "text" }
  | { kind: "number"; min: number; max: number }
);
export interface LabContext {
  values: LabValues;
  change: (key: string, value: LabValue) => void;
  log: (message: string) => void;
}
export interface LabExample {
  preview: ReactNode;
  code: string;
}
export interface LabEntry {
  name: string;
  controls: readonly LabControl[];
  build: (context: LabContext) => LabExample;
}
export interface ExampleOptions {
  imports?: readonly string[];
  setup?: readonly string[];
  before?: string;
  after?: string;
}
