import type { WorkspaceRule } from "core/Workspace/Workspace";
import type { TagManagerInput } from "runtime/tag-manager-runtime.d";

export interface TagManagerDialogProps {
  commands?: {
    close: () => void;
    save: (input: TagManagerInput) => unknown | Promise<unknown>;
    setRuleDeletionConfirmation: (enabled: boolean) => void;
  };
}

export type RuleField = keyof WorkspaceRule;

export type TagKind = "layer" | "content";

export interface RuleCardProps {
  kind: TagKind;
  name: string;
  color: string;
  rule: WorkspaceRule;
  onColorChange: (color: string) => void;
  onRuleChange: (rule: WorkspaceRule) => void;
  onRemove: () => void;
}

export interface RuleColumnProps {
  kind: TagKind;
  title: string;
  description: string;
  values: Record<string, string>;
  rules: Record<string, WorkspaceRule>;
  defaultColor: string;
  onChange: (values: Record<string, string>, rules: Record<string, WorkspaceRule>) => void;
  onError: (message: string) => void;
  onRequestRemove: (name: string) => void;
}
