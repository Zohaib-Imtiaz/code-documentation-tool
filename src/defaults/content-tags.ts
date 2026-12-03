import type { WorkspaceRule } from "core/Workspace/Workspace.d";

/** Default content-tag names and colors for a new workspace. */
export const DEFAULT_CONTENT_TAGS: Readonly<Record<string, string>> = {
  Config: "#a855f7",
  Frontend: "#22c55e",
  Backend: "#ef4444",
  Docker: "#0ea5e9",
};

export const DEFAULT_CONTENT_TAG_RULES: Readonly<Record<string, WorkspaceRule>> = {
  Config: {
    names: ["config", "config.*", ".env", ".env.*"],
    paths: [],
    extensions: ["json", "yaml", "yml", "toml", "env"],
  },
  Frontend: {
    names: [],
    paths: [],
    extensions: ["ts", "tsx", "js", "jsx", "html", "css", "scss", "vue", "svelte"],
  },
  Backend: {
    names: [],
    paths: [],
    extensions: ["py", "go", "rs", "java", "php", "c", "cpp", "sql"],
  },
  Docker: {
    names: ["Dockerfile", "docker-compose.yml", "docker-compose.yaml", ".dockerignore"],
    paths: ["docker", "containers"],
    extensions: [],
  },
};
