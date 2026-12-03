import { type TreeItemData } from "components/Tree/Tree";
import type { Placement } from "components/shared/types";
import "playground/playground.css";
export const placements: Placement[] = [
  "bottom-left",
  "bottom-center",
  "bottom-right",
  "top-left",
  "top-center",
  "top-right",
  "left-center",
  "right-center",
];
export const options = [
  {
    value: "frontend",
    label: "Frontend",
    color: "#3b82f6",
    description: "User-facing application code",
  },
  { value: "backend", label: "Backend", color: "#22c55e", description: "Services and APIs" },
  { value: "docs", label: "Documentation", color: "#a855f7" },
  { value: "disabled", label: "Unavailable option", color: "#64748b", disabled: true },
  { value: "quality", label: "Quality", color: "#06b6d4" },
  { value: "accessibility", label: "Accessibility", color: "#f59e0b" },
  { value: "tooling", label: "Tooling", color: "#ec4899" },
  { value: "configuration", label: "Configuration", color: "#8b5cf6" },
  { value: "data", label: "Data", color: "#14b8a6" },
  { value: "security", label: "Security", color: "#ef4444" },
  { value: "testing", label: "Testing", color: "#84cc16" },
  { value: "operations", label: "Operations", color: "#f97316" },
];
export const treeItems: readonly TreeItemData<string>[] = [
  {
    id: "src",
    label: "src",
    value: "src",
    children: [
      {
        id: "components",
        label: "components",
        value: "components",
        children: [
          { id: "button", label: "Button.tsx", value: "Button.tsx" },
          { id: "select", label: "Select.tsx", value: "Select.tsx" },
        ],
      },
      { id: "main", label: "main.tsx", value: "main.tsx" },
    ],
  },
  {
    id: "tests",
    label: "tests",
    value: "tests",
    children: [
      {
        id: "playground",
        label: "playground-components.spec.ts",
        value: "playground-components.spec.ts",
      },
    ],
  },
  { id: "package", label: "package.json", value: "package.json" },
];
export const treeLayers: Record<string, string> = {
  src: "Core",
  components: "UI",
  button: "UI",
  select: "UI",
  main: "Core",
  tests: "Quality",
  playground: "Quality",
  package: "Config",
};
