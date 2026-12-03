import { processWorkspaceJson } from "runtime/workspace-processing-runtime";

import { MAX_WORKSPACE_JSON_BYTES } from "core/Workspace/Workspace.validation";

import { clearConnectedDirectories, getConnectionRevision } from "filesystem/browser-filesystem";

import { appendApplicationLog, showApplicationNotice } from "runtime/feedback-controller";

import type { DirectoryNode } from "state/application-store";

import { initializeFirstVersion } from "runtime/version-runtime";
import { applicationStore, setApplicationState } from "state/application-store";

/** Implements download within runtime/version-runtime; delegates to URL.createObjectURL, document.createElement, anchor.click, window.setTimeout.
 * @param text Typed text input.
 * @param filename Typed filename input.
 * @param mime Typed mime input.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Assignments: anchor.href, anchor.download.
 */
function download(text: string, filename: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(
    /** Runs the window.setTimeout callback; produces URL.revokeObjectURL(url). No arguments. Returns: void; effect only. */ () =>
      URL.revokeObjectURL(url),
    0,
  );
}

/** Validates an uploaded bounded JSON file using adaptive background processing, then detaches disk handles and publishes the imported workspace only if its captured inputs are still current.
 * @param file Typed file input.
 * @returns Promise of DirectoryNode; rejection follows the stated failure/guard contract.
 * @remarks Branches on file.size > MAX_WORKSPACE_JSON_BYTES; !isCurrent(). Awaited work: processWorkspaceJson("import", { text: await file.text(), configuration: state.workspace.…; file.text().
 * @throws new Error("Workspace JSON exceeds the 32 MiB import limit."); new DOMException("Workspace changed during import. Try again in the intended workspace.", "AbortError")
 */
export async function importWorkspaceJson(file: File): Promise<DirectoryNode> {
  const revision = getConnectionRevision();
  if (file.size > MAX_WORKSPACE_JSON_BYTES)
    throw new Error("Workspace JSON exceeds the 32 MiB import limit.");
  const state = applicationStore.getSnapshot();

  /** Implements isCurrent within runtime/version-runtime; produces revision === getConnectionRevision() && current.tree.treeData === state.tree.treeData && current.workspace.configuration === state.workspace.configuration.
   * @returns boolean produced by the described calculation or render.
   */
  const isCurrent = (): boolean => {
    const current = applicationStore.getSnapshot();
    return (
      revision === getConnectionRevision() &&
      current.tree.treeData === state.tree.treeData &&
      current.workspace.configuration === state.workspace.configuration
    );
  };
  const { input, configuration } = await processWorkspaceJson(
    "import",
    { text: await file.text(), configuration: state.workspace.configuration },
    file.size,
    {
      title: `Prepare import ${file.name}`,
      revision: String(revision),
      isCurrent,
    },
  );
  if (!isCurrent())
    throw new DOMException(
      "Workspace changed during import. Try again in the intended workspace.",
      "AbortError",
    );
  const tree = input.treeData;
  clearConnectedDirectories();
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, configuration, connectionStatus: "unbound", diskStatus: "Disk: Unbound", onboarding: null, rescan: null }, …; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      workspace: {
        ...previous.workspace,
        configuration,
        connectionStatus: "unbound",
        diskStatus: "Disk: Unbound",
        onboarding: null,
        rescan: null,
      },
      ui: {
        ...previous.ui,
        iconHydration: { status: "idle", packId: "", message: "", missingAssets: 0 },
      },
    }),
  );
  initializeFirstVersion(
    tree,
    input.versionLabel || "Imported",
    `Imported tree from '${file.name}'.`,
  );
  appendApplicationLog(`Successfully imported workspace structure from '${file.name}'.`);
  return tree;
}

/** Downloads the current tree and configuration as a JSON backup, or explains when nothing is loaded; serialization/download failures propagate to event feedback.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on !tree.
 */
export function exportWorkspaceJson(): void {
  const state = applicationStore.getSnapshot();
  const tree = state.tree.treeData;
  if (!tree) {
    showApplicationNotice({
      title: "Nothing to export",
      message: "No directory workspace data is loaded to export.",
    });
    return;
  }
  const data = {
    schemaVersion: 1,
    versionLabel: state.workspace.versionLabel,
    timestamp: new Date().toISOString(),
    userId: state.user.userId,
    ...state.workspace.configuration,
    treeData: tree,
  };
  download(
    JSON.stringify(data, null, 2),
    `${tree.name}_${state.workspace.versionLabel}.json`,
    "application/json",
  );
  appendApplicationLog("Exported JSON structure backup.");
}

/** Recursively formats node names, architecture tags and documentation as an indented Markdown hierarchy.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @param depth Typed depth input; defaults to 0.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on node.description; node.purpose. Assignments: value.
 */
function nodeToMarkdown(node: DirectoryNode, depth = 0): string {
  const indent = "  ".repeat(depth);
  const tags = node.contentTags?.length ? ` | Content: ${node.contentTags.join(", ")}` : "";
  let value = `${indent}* ${node.type === "folder" ? "Folder" : "File"} **${node.name}** \`[Layer: ${node.layer || "Unassigned"}]${tags}\`\n`;
  if (node.description) value += `${indent}  *Description:* ${node.description}\n`;
  if (node.purpose) value += `${indent}  *Purpose:* ${node.purpose}\n`;
  node.children?.forEach(
    /** Runs the node.children?.forEach; delegates to nodeToMarkdown. Inputs: child. Returns: void; effect only. Updates: value. */ (
      child,
    ) => {
      value += nodeToMarkdown(child, depth + 1);
    },
  );
  return value;
}

/** Downloads a Markdown representation of the active workspace and appends an activity entry; absent workspaces produce a notice.
 * @returns No return value; applies the described interaction or side effect.
 * @remarks Branches on !tree.
 */
export function exportWorkspaceMarkdown(): void {
  const state = applicationStore.getSnapshot();
  const tree = state.tree.treeData;
  if (!tree) {
    showApplicationNotice({
      title: "Nothing to export",
      message: "No directory workspace structure is loaded to export.",
    });
    return;
  }
  const markdown = `# Directory Visualizer Export: ${tree.name}\n\n**Active Version:** ${state.workspace.versionLabel}\n**Export Timestamp:** ${new Date().toLocaleString()}\n\n## File Hierarchy\n\n${nodeToMarkdown(tree)}`;
  download(markdown, `${tree.name}_documentation.md`, "text/markdown");
  appendApplicationLog("Exported Markdown documentation file.");
}
