import { useTranslation } from "shared/localization/use-translation";

import type {
  DetailsCommands,
  DetailsDraft,
  DetailsFilePreview,
  DetailsProps,
  DetailsSnapshot,
} from "features/Details/Details.d";

import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";

import { showApplicationNotice } from "runtime/feedback-controller";

import { getWorkspaceRuntime } from "runtime/workspace-runtime";

import { useApplicationSelector } from "state/react-store";

const EMPTY_SNAPSHOT: DetailsSnapshot = {
  node: null,
  hasWorkspace: false,
  hasDisk: false,
  isRoot: false,
  layers: [],
  contentTags: [],
};

const EMPTY_DRAFT: DetailsDraft = {
  name: "",
  layer: "",
  contentTags: [],
  description: "",
  purpose: "",
};
/** Owns Details's state, subscriptions and interaction commands independently of its visual layout.
 * @param props Consumer configuration and callbacks for this component instance.
 * @returns Current view state and actions, without adding DOM or changing consumer ownership.
 */
export function useDetailsModel({
  commands,
  onConnectWorkspace,
  onLoadSampleProject,
}: DetailsProps) {
  const { t } = useTranslation();
  const iconTheme = useApplicationSelector(
    /** Reads state.user.settings.iconTheme for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.user.settings.iconTheme,
  );
  const customIconMap = useApplicationSelector(
    /** Reads state.user.settings.customIconMap for the React subscription without mutating the published snapshot. Inputs: state. Returns: CustomIconMap. */ (
      state,
    ) => state.user.settings.customIconMap,
  );
  const selectedPath = useApplicationSelector(
    /** Reads state.tree.selectedPath for the React subscription without mutating the published snapshot. Inputs: state. Returns: string | null. */ (
      state,
    ) => state.tree.selectedPath,
  );
  const treeData = useApplicationSelector(
    /** Reads state.tree.treeData for the React subscription without mutating the published snapshot. Inputs: state. Returns: DirectoryNode | null. */ (
      state,
    ) => state.tree.treeData,
  );
  const nodeCount = useApplicationSelector(
    /** Reads state.workspace.nodeCount for the React subscription without mutating the published snapshot. Inputs: state. Returns: number. */ (
      state,
    ) => state.workspace.nodeCount,
  );
  const editRequestId = useApplicationSelector(
    /** Reads state.ui.detailsEditRequestId for the React subscription without mutating the published snapshot. Inputs: state. Returns: number. */ (
      state,
    ) => state.ui.detailsEditRequestId,
  );
  const workspace = commands ? null : getWorkspaceRuntime();
  const actions = useMemo<DetailsCommands>(
    /** Runs the memoized useMemo; produces commands ?? ({ getSnapshot: workspace!.getDetailsSnapshot, getFilePreview: workspace!.getFilePreview, releaseFilePreview: workspace!.releaseFilePreview, save: …. No arguments. Returns: DetailsCommands. */ () =>
      commands ?? {
        getSnapshot: workspace!.getDetailsSnapshot,
        getFilePreview: workspace!.getFilePreview,
        releaseFilePreview: workspace!.releaseFilePreview,
        save: workspace!.saveDetails,
        deleteSelected: workspace!.deleteSelected,
        copySelectedPath: workspace!.copySelectedPath,
        downloadSelectedFile: workspace!.downloadSelectedFile,
        focusSelectedFolder: workspace!.focusSelectedFolder,
        /** Implements openAddNode within features/Details/Details; produces workspace!.requestAddNode(selectedPath). No arguments. Returns: void; effect only. */ openAddNode:
          () => workspace!.requestAddNode(selectedPath),
        selectNode: workspace!.selectNode,
      },
    [commands, selectedPath, workspace],
  );
  const [snapshot, setSnapshot] = useState<DetailsSnapshot>(EMPTY_SNAPSHOT);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<DetailsDraft>(EMPTY_DRAFT);
  const [preview, setPreview] = useState<DetailsFilePreview>({ kind: "none" });
  const node = snapshot.node;
  const refresh = useCallback(
    /** Runs the memoized useCallback; produces next. No arguments. Returns: DetailsSnapshot. */ (): DetailsSnapshot => {
      const next = actions?.getSnapshot() ?? EMPTY_SNAPSHOT;
      setSnapshot(next);
      return next;
    },
    [actions],
  );

  useEffect(
    /** Runs the lifecycle effect; delegates to refresh. No arguments. Returns: void; effect only. */ () => {
      const next = refresh();
      setEditing(false);
      setDraft(
        next.node
          ? {
              name: next.node.name,
              layer: next.node.layer ?? "",
              contentTags: next.node.contentTags ?? [],
              description: next.node.description ?? "",
              purpose: next.node.purpose ?? "",
            }
          : EMPTY_DRAFT,
      );
    },
    [selectedPath, treeData, nodeCount, refresh],
  );
  const onEditRequest = useEffectEvent(
    /** Runs the lifecycle effect; delegates to refresh. No arguments. Returns: void; effect only. Guards: !editRequestId; next.node. */ () => {
      if (!editRequestId) return;
      const next = refresh();
      if (next.node) setEditing(true);
    },
  );

  useEffect(
    /** Runs the lifecycle effect; delegates to onEditRequest. No arguments. Returns: void; effect only. */ () => {
      onEditRequest();
    },
    [editRequestId],
  );
  const previewPath = node?.path;
  const previewType = node?.type;

  useEffect(
    /** Runs the lifecycle effect; produces undefined or () => { active = false; actions.releaseFilePreview(); }. No arguments. Returns: (() => void) | undefined. Guards: !previewPath || previewType !== "file" || !snapshot.hasDisk || !actions. */ () => {
      let active = true;
      if (!previewPath || previewType !== "file" || !snapshot.hasDisk || !actions) {
        setPreview({ kind: "none" });
        return undefined;
      }
      setPreview({ kind: "text", text: "Loading file content from disk…" });
      void actions
        .getFilePreview(previewPath)
        .then(
          /** Runs the promise then continuation; completes the local control-flow step. Inputs: next. Returns: void; effect only. Guards: active. */ (
            next,
          ) => {
            if (active) setPreview(next);
          },
        )
        .catch(
          /** Runs the promise catch continuation; delegates to String. Inputs: reason. Returns: void; effect only. Guards: active. */ (
            reason: unknown,
          ) => {
            if (active)
              setPreview({
                kind: "error",
                message: reason instanceof Error ? reason.message : String(reason),
              });
          },
        );
      return /** Runs the returned cleanup/subscription callback; delegates to actions.releaseFilePreview. No arguments. Returns: void; effect only. Updates: active. */ () => {
        active = false;
        actions.releaseFilePreview();
      };
    },
    [actions, previewPath, previewType, snapshot.hasDisk],
  );
  const children = useMemo(
    /** Runs the memoized useMemo; produces node?.type === "folder" ? node.children ?? [] : []. No arguments. Returns: readonly DirectoryNodeView[]. */ () =>
      node?.type === "folder" ? (node.children ?? []) : [],
    [node],
  );

  /** Implements startEditing within features/Details/Details; completes the local control-flow step.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !node.
   */
  const startEditing = (): void => {
    if (!node) return;
    setDraft({
      name: node.name,
      layer: node.layer ?? "",
      contentTags: node.contentTags ?? [],
      description: node.description ?? "",
      purpose: node.purpose ?? "",
    });
    setEditing(true);
  };

  /** Implements save within features/Details/Details; delegates to draft.name.trim, actions.save, refresh, showApplicationNotice, String.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on !actions || !draft.name.trim(); next.node. Awaited work: actions.save({ ...draft, name: draft.name.trim() }).
   */
  const save = async (): Promise<void> => {
    if (!actions || !draft.name.trim()) return;
    setSaving(true);
    try {
      await actions.save({ ...draft, name: draft.name.trim() });
      const next = refresh();
      if (next.node)
        setDraft({
          name: next.node.name,
          layer: next.node.layer ?? "",
          contentTags: next.node.contentTags ?? [],
          description: next.node.description ?? "",
          purpose: next.node.purpose ?? "",
        });
      setEditing(false);
    } catch (reason) {
      showApplicationNotice({
        title: t("ui.details.could.not.be.saved"),
        message: reason instanceof Error ? reason.message : String(reason),
      });
    } finally {
      setSaving(false);
    }
  };
  return {
    onConnectWorkspace,
    onLoadSampleProject,
    t,
    iconTheme,
    customIconMap,
    treeData,
    actions,
    snapshot,
    editing,
    setEditing,
    saving,
    draft,
    setDraft,
    preview,
    node,
    children,
    startEditing,
    save,
  };
}
