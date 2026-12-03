import { assertWorkspaceReady } from "core/Workspace/Workspace";
import {
  applyWorkspaceRules,
  withCompleteWorkspaceRules,
  type WorkspaceContentTagRuleChange,
  type WorkspaceLayerRuleChange,
} from "core/Workspace/Workspace.configuration";
import { getConnectionRevision } from "filesystem/browser-filesystem";
import { appendApplicationLog, showApplicationNotice } from "runtime/feedback-controller";
import { saveWorkspaceConfiguration } from "runtime/settings-runtime";
import type { TagManagerInput, TagRuleUpdateSummary } from "runtime/tag-manager-runtime.d";
import { applicationStore, setApplicationState } from "state/application-store";

/** Implements openTagManager within runtime/tag-manager-runtime; completes the local control-flow step.
 * @returns No return value; applies the described interaction or side effect.
 */
export function openTagManager(): void {
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, tagManagerOpen: true } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({ ...previous, ui: { ...previous.ui, tagManagerOpen: true } }),
  );
}

/** Implements closeTagManager within runtime/tag-manager-runtime; completes the local control-flow step.
 * @returns No return value; applies the described interaction or side effect.
 */
export function closeTagManager(): void {
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, ui: { ...previous.ui, tagManagerOpen: false } }); preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({ ...previous, ui: { ...previous.ui, tagManagerOpen: false } }),
  );
}

/** Formats a bounded preview of changed layer assignments for the activity log, including an overflow count.
 * @param changes Typed changes input.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !changes.length; changes.length > visible.length.
 */
function formatLayerChanges(changes: readonly WorkspaceLayerRuleChange[]): string {
  if (!changes.length) return "Layers: none.";
  const visible = changes
    .slice(0, 12)
    .map(
      /** Runs the changes.slice(0, 12).map; produces ` ${change.path}: ${change.from} → ${change.to}`. Inputs: change. Returns: string. */ (
        change,
      ) => `  ${change.path}: ${change.from} → ${change.to}`,
    );
  if (changes.length > visible.length) visible.push(`  +${changes.length - visible.length} more`);
  return `Layers:\n${visible.join("\n")}`;
}

/** Formats a bounded before/after preview of changed tag sets for the activity log, including an overflow count.
 * @param changes Typed changes input.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !changes.length; changes.length > visible.length.
 */
function formatContentTagChanges(changes: readonly WorkspaceContentTagRuleChange[]): string {
  if (!changes.length) return "Content tags: none.";
  const visible = changes
    .slice(0, 12)
    .map(
      /** Runs the changes.slice(0, 12).map; produces ` ${change.path}: [${change.from.join(", ") || "none"}] → [${change.to.join(", ") || "none"}]`. Inputs: change. Returns: string. */ (
        change,
      ) =>
        `  ${change.path}: [${change.from.join(", ") || "none"}] → [${change.to.join(", ") || "none"}]`,
    );
  if (changes.length > visible.length) visible.push(`  +${changes.length - visible.length} more`);
  return `Content tags:\n${visible.join("\n")}`;
}

/** Computes batch layer/tag changes from a captured tree, persists configuration before publishing and rejects stale or failed saves. A failed persistence attempt leaves the live tree and configuration unchanged.
 * @param input Validated command input or unknown external data to validate before use.
 * @returns Promise of TagRuleUpdateSummary; rejection follows the stated failure/guard contract.
 * @remarks Branches on !isCurrent(); hadWorkspace. Awaited work: saveWorkspaceConfiguration(configuration, isCurrent).
 * @throws new Error("Workspace changed during tag saving. Review and retry.")
 */
export async function saveTagsAndLayers(input: TagManagerInput): Promise<TagRuleUpdateSummary> {
  assertWorkspaceReady(applicationStore.getSnapshot().workspace.connectionStatus);
  const revision = getConnectionRevision();
  const before = applicationStore.getSnapshot();
  const configuration = withCompleteWorkspaceRules({
    ...before.workspace.configuration,
    layers: { ...input.layers },
    contentTags: { ...input.contentTags },
    layerRules: structuredClone(input.layerRules),
    contentTagRules: structuredClone(input.contentTagRules),
  });
  const result = before.tree.treeData
    ? applyWorkspaceRules(configuration, before.tree.treeData)
    : null;
  const layerChanges = result?.layerChanges ?? [],
    contentTagChanges = result?.contentTagChanges ?? [];
  const hadWorkspace = Boolean(result);

  /** Implements isCurrent within runtime/tag-manager-runtime; produces revision === getConnectionRevision() && before.tree.treeData === applicationStore.getSnapshot().tree.treeData && before.workspace.configuration === application….
   * @returns boolean produced by the described calculation or render.
   */
  const isCurrent = (): boolean =>
    revision === getConnectionRevision() &&
    before.tree.treeData === applicationStore.getSnapshot().tree.treeData &&
    before.workspace.configuration === applicationStore.getSnapshot().workspace.configuration;
  await saveWorkspaceConfiguration(configuration, isCurrent);
  if (!isCurrent()) throw new Error("Workspace changed during tag saving. Review and retry.");
  setApplicationState(
    /** Computes the next ApplicationState state from ({ ...previous, workspace: { ...previous.workspace, configuration, ...(result ? { syncStatus: "Changes Pending", hasUnsavedChanges: true } : {}) }, tree: resul…; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
      previous,
    ) => ({
      ...previous,
      workspace: {
        ...previous.workspace,
        configuration,
        ...(result ? { syncStatus: "Changes Pending", hasUnsavedChanges: true } : {}),
      },
      tree: result ? { ...previous.tree, treeData: result.treeData } : previous.tree,
    }),
  );
  closeTagManager();

  if (hadWorkspace) {
    appendApplicationLog(
      [
        "Applied tag rules.",
        `Layer assignments changed: ${layerChanges.length}.`,
        formatLayerChanges(layerChanges),
        `Content-tag sets changed: ${contentTagChanges.length}.`,
        formatContentTagChanges(contentTagChanges),
      ].join("\n"),
    );
    showApplicationNotice({
      title: "Tag rules applied",
      message: `Updated ${layerChanges.length} node layer assignment(s) and ${contentTagChanges.length} node content-tag set(s) from the configured rules.`,
    });
  } else {
    appendApplicationLog("Updated architectural layers, content tags, and matching rules.");
    showApplicationNotice({
      title: "Tag rules saved",
      message:
        "The configuration was saved. Load a workspace to apply these rules to worktree nodes.",
    });
  }

  return {
    layerAssignmentsChanged: layerChanges.length,
    contentTagSetsChanged: contentTagChanges.length,
  };
}

export type { TagManagerInput, TagRuleUpdateSummary } from "runtime/tag-manager-runtime.d";
