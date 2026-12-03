import {
  mdiDatabaseOutline,
  mdiFileCodeOutline,
  mdiFileCogOutline,
  mdiFileDocumentOutline,
  mdiFileImageOutline,
  mdiFileOutline,
  mdiFolderOpenOutline,
  mdiFolderOutline,
} from "@mdi/js";
import type { CustomIconMap } from "core/IconTheme/custom-icons";
import { isImagePath } from "core/IconTheme/icon-paths";
import type { WorkspaceIconDescriptor } from "core/IconTheme/IconTheme.d";
import type { IconName } from "shared/icons/icon-names.d";
import type { DirectoryNode } from "state/application-store";

const EXTENSIONS: Record<string, { name: IconName; color: string; path: string }> = {};
for (const extension of ["ts", "tsx", "js", "jsx", "html", "css", "scss", "py", "go", "rs", "sh"]) {
  EXTENSIONS[extension] = {
    name: "file-code",
    color: `var(--dv-icon-${["tsx", "jsx"].includes(extension) ? "react" : ["scss", "css"].includes(extension) ? "css" : ["ts", "js", "html", "py"].includes(extension) ? extension : "code"})`,
    path: mdiFileCodeOutline,
  };
}
for (const extension of ["json", "yaml", "yml", "env"])
  EXTENSIONS[extension] = {
    name: extension === "json" ? "file-json" : "settings",
    color: "var(--dv-icon-config)",
    path: mdiFileCogOutline,
  };
for (const extension of ["png", "jpg", "jpeg", "svg", "gif", "webp"])
  EXTENSIONS[extension] = {
    name: "file-image",
    color: "var(--dv-icon-image)",
    path: mdiFileImageOutline,
  };
for (const extension of ["md", "txt", "mdx"])
  EXTENSIONS[extension] = {
    name: "file-text",
    color: "var(--dv-icon-document)",
    path: mdiFileDocumentOutline,
  };
EXTENSIONS.sql = { name: "database", color: "var(--dv-icon-code)", path: mdiDatabaseOutline };

/** Maps node type/name/extension and expansion state to a bundled preset SVG descriptor.
 * @param requestedTheme Typed requestedTheme input.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @param expanded Typed expanded input.
 * @returns WorkspaceIconDescriptor produced by the described calculation or render.
 * @remarks Branches on theme === "material".
 */
export function resolveWorkspacePresetIcon(
  requestedTheme: string,
  node: Pick<DirectoryNode, "name" | "type">,
  expanded: boolean,
): WorkspaceIconDescriptor {
  // Preserve previously saved preset IDs while replacing their glyph rendering.
  const theme =
    requestedTheme === "material"
      ? "material"
      : ["outline", "unicode"].includes(requestedTheme)
        ? "outline"
        : ["compact", "brackets"].includes(requestedTheme)
          ? "compact"
          : "lucide";
  const folder = node.type === "folder";
  const extension = node.name.includes(".")
    ? (node.name.split(".").pop()?.toLowerCase() ?? "")
    : "";
  const definition = EXTENSIONS[extension];
  const color =
    theme === "outline" || theme === "compact"
      ? "currentColor"
      : folder
        ? "var(--dv-icon-folder)"
        : definition?.color;
  if (theme === "material")
    return {
      kind: "path",
      value: folder
        ? expanded
          ? mdiFolderOpenOutline
          : mdiFolderOutline
        : (definition?.path ?? mdiFileOutline),
      color,
    };
  return {
    kind: "named",
    value: folder ? (expanded ? "folder-open" : "folder") : (definition?.name ?? "file"),
    color,
    strokeWidth: theme === "compact" ? 1.5 : 2,
  };
}

/** Builds a typed workspace icon descriptor with its preset color and glyph source.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @param fallback Typed fallback input.
 * @returns WorkspaceIconDescriptor produced by the described calculation or render.
 * @remarks Branches on !value; /^(?:data:|blob:|https?:)/i.test(value).
 */
function descriptor(
  value: string | undefined,
  fallback: WorkspaceIconDescriptor,
): WorkspaceIconDescriptor {
  if (!value) return fallback;
  if (/^(?:data:|blob:|https?:)/i.test(value)) return { kind: "image", value };
  // Disk-relative assets cannot be addressed by the page URL. Render a preset
  // until hydration supplies a Blob URL, including when an asset is missing.
  return isImagePath(value) ? fallback : { kind: "text", value };
}

/** Resolves custom assets or compatible legacy identifiers before falling back to the requested bundled workspace preset.
 * @param requestedTheme Typed requestedTheme input.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @param expanded Typed expanded input.
 * @param customMap Typed customMap input; defaults to {}.
 * @returns WorkspaceIconDescriptor produced by the described calculation or render.
 * @remarks Branches on requestedTheme !== "custom"; node.type === "folder".
 */
export function resolveWorkspaceIcon(
  requestedTheme: string,
  node: Pick<DirectoryNode, "name" | "type">,
  expanded: boolean,
  customMap: CustomIconMap = {},
): WorkspaceIconDescriptor {
  const fallback = resolveWorkspacePresetIcon("lucide", node, expanded);
  if (requestedTheme !== "custom")
    return resolveWorkspacePresetIcon(requestedTheme, node, expanded);
  const name = node.name.toLowerCase();
  if (node.type === "folder")
    return descriptor(
      expanded
        ? (customMap.folderNamesExpanded?.[name] ??
            customMap.folderOpen ??
            customMap.folderExpanded ??
            customMap.folder)
        : (customMap.folderNames?.[name] ?? customMap.folderClosed ?? customMap.folder),
      fallback,
    );
  const extension = name.includes(".") ? (name.split(".").pop() ?? "") : "";
  const direct = customMap[name],
    extensionDirect = customMap[extension];
  return descriptor(
    customMap.fileNames?.[name] ??
      customMap.ext?.[extension] ??
      (typeof direct === "string" ? direct : undefined) ??
      (typeof extensionDirect === "string" ? extensionDirect : undefined) ??
      customMap.defaultFile ??
      customMap.file,
    fallback,
  );
}
export type { PresetIconThemeName, WorkspaceIconDescriptor } from "core/IconTheme/IconTheme.d";
