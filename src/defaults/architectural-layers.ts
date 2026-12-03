import type { WorkspaceRule } from "core/Workspace/Workspace.d";

/** Default architectural-layer names and colors for a new workspace. */
export const DEFAULT_LAYERS: Readonly<Record<string, string>> = {
  Frontend: "#22c55e",
  Backend: "#ef4444",
  Config: "#a855f7",
};

export const DEFAULT_LAYER_RULES: Readonly<Record<string, WorkspaceRule>> = {
  Frontend: {
    names: ["src", "public", "components", "views", "pages", "assets"],
    paths: [],
    extensions: ["ts", "tsx", "js", "jsx", "html", "css", "scss", "vue", "svelte"],
  },
  Backend: {
    names: ["server", "api", "controllers", "models", "routes"],
    paths: [],
    extensions: ["py", "go", "rs", "java", "php", "c", "cpp", "sql"],
  },
  Config: { names: ["config"], paths: [], extensions: [] },
};
