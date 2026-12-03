import { useTranslation } from "shared/localization/use-translation";

import type {
  AddNodeInput,
  HeaderFeatureCommands,
  HeaderFeatureSnapshot,
  HeaderProps,
  SaveVersionInput,
} from "features/Header/Header.d";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import { showApplicationNotice } from "runtime/feedback-controller";

import { getHeaderSnapshot, loadVersion, saveVersion } from "runtime/version-runtime";

import { getWorkspaceRuntime } from "runtime/workspace-runtime";

import { useApplicationSelector } from "state/react-store";

/** Owns Header's state, subscriptions and interaction commands independently of its visual layout.
 * @param props Consumer configuration and callbacks for this component instance.
 * @returns Current view state and actions, without adding DOM or changing consumer ownership.
 */
export function useHeaderModel({
  onConnectWorkspace,
  onRescanWorkspace,
  onToggleTheme,
  commands: providedCommands,
  userSettingsCommands,
  onNotice = showApplicationNotice,
  headingLevel = 1,
}: HeaderProps) {
  const { t, source } = useTranslation();
  const Title: "h1" | "h2" = headingLevel === 2 ? "h2" : "h1";
  const workspace = getWorkspaceRuntime();
  const userId = useApplicationSelector(
    /** Reads state.user.userId for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.user.userId,
  );
  const nodeCount = useApplicationSelector(
    /** Reads state.workspace.nodeCount for the React subscription without mutating the published snapshot. Inputs: state. Returns: number. */ (
      state,
    ) => state.workspace.nodeCount,
  );
  const versionLabel = useApplicationSelector(
    /** Reads state.workspace.versionLabel for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.workspace.versionLabel,
  );
  const syncStatus = useApplicationSelector(
    /** Reads state.workspace.syncStatus for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.workspace.syncStatus,
  );
  const diskStatus = useApplicationSelector(
    /** Reads state.workspace.diskStatus for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.workspace.diskStatus,
  );
  const connectionStatus = useApplicationSelector(
    /** Reads state.workspace.connectionStatus for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceConnectionStatus. */ (
      state,
    ) => state.workspace.connectionStatus,
  );
  const theme = useApplicationSelector(
    /** Reads state.ui.theme for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.ui.theme,
  );
  const preferences = useApplicationSelector(
    /** Reads state.ui.preferences for the React subscription without mutating the published snapshot. Inputs: state. Returns: { dirty: boolean; saving: boolean; error: string; }. */ (
      state,
    ) => state.ui.preferences,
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
  const addNodeRequest = useApplicationSelector(
    /** Reads state.ui.addNodeRequest for the React subscription without mutating the published snapshot. Inputs: state. Returns: { id: number; targetPath: string | null; } | null. */ (
      state,
    ) => state.ui.addNodeRequest,
  );
  const workspaceBound = diskStatus === "Disk: Bound" && connectionStatus === "connected";
  const workspaceBusy = connectionStatus === "connecting" || connectionStatus === "onboarding";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const versions = useApplicationSelector(
    /** Reads state.versions for the React subscription without mutating the published snapshot. Inputs: state. Returns: { items: VersionSnapshot[]; currentIndex: number; }. */ (
      state,
    ) => state.versions,
  );
  const configuration = useApplicationSelector(
    /** Reads state.workspace.configuration for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceConfiguration. */ (
      state,
    ) => state.workspace.configuration,
  );
  const [preferredTargetPath, setPreferredTargetPath] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addNodeOpen, setAddNodeOpen] = useState(false);
  const [saveVersionOpen, setSaveVersionOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const commands = useMemo<HeaderFeatureCommands>(
    /** Runs the memoized useMemo; produces providedCommands ?? { getSnapshot: getHeaderSnapshot, loadSampleProject: workspace.loadSampleProject, addNode: workspace.addNode, saveVersion, loadVersion, imp…. No arguments. Returns: HeaderFeatureCommands. */ () =>
      providedCommands ?? {
        getSnapshot: getHeaderSnapshot,
        loadSampleProject: workspace.loadSampleProject,
        addNode: workspace.addNode,
        saveVersion,
        loadVersion,
        /** Implements importJson within features/Header/Header; delegates to importWorkspaceJson. Inputs: file. Returns: Promise<void>. Awaits: importWorkspaceJson(file). */ importJson:
          async (file) => {
            await importWorkspaceJson(file);
          },
        exportJson: exportWorkspaceJson,
        exportMarkdown: exportWorkspaceMarkdown,
      },
    [providedCommands, workspace],
  );
  const snapshot = useMemo<HeaderFeatureSnapshot>(
    /** Runs the memoized useMemo; produces commands.getSnapshot({ tree: { treeData, selectedPath }, workspace: { configuration }, versions }). No arguments. Returns: HeaderFeatureSnapshot. */ () =>
      commands.getSnapshot({
        tree: { treeData, selectedPath },
        workspace: { configuration },
        versions,
      }),
    [commands, configuration, selectedPath, treeData, versions],
  );
  const refreshSnapshot = useCallback(
    /** Runs the memoized useCallback; produces commands.getSnapshot(). No arguments. Returns: HeaderFeatureSnapshot. */ (): HeaderFeatureSnapshot =>
      commands.getSnapshot(),
    [commands],
  );
  const openAddNode = useCallback(
    /** Runs the memoized useCallback; delegates to refreshSnapshot, showApplicationNotice. Inputs: targetPath. Returns: void; effect only. Guards: !next.hasWorkspace. */ (
      targetPath?: string | null,
    ): void => {
      const next = refreshSnapshot();
      if (!next.hasWorkspace) {
        onNotice({
          title: t("ui.load.a.workspace.first"),
          message: "Connect a workspace or load the sample project before adding a node.",
        });
        return;
      }
      setPreferredTargetPath(targetPath ?? selectedPath ?? next.selectedPath);
      setAddNodeOpen(true);
    },
    [onNotice, refreshSnapshot, selectedPath, t],
  );

  /** Implements openVersions within features/Header/Header; delegates to refreshSnapshot, showApplicationNotice.
   * @param mode Typed mode input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !next.hasWorkspace; mode === "history".
   */
  const openVersions = (mode: "history" | "save"): void => {
    const next = refreshSnapshot();
    if (!next.hasWorkspace) {
      onNotice({
        title: t("ui.load.a.workspace.first"),
        message: "Connect a workspace or load the sample project before managing versions.",
      });
      return;
    }
    if (mode === "history") setHistoryOpen(true);
    else setSaveVersionOpen(true);
  };

  /** Implements run within features/Header/Header; delegates to action, refreshSnapshot, showApplicationNotice, String.
   * @param action Typed action input.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: action(commands).
   */
  const run = async (
    action: (commands: HeaderFeatureCommands) => void | Promise<void>,
  ): Promise<void> => {
    try {
      await action(commands);
      refreshSnapshot();
    } catch (reason) {
      onNotice({
        title: t("ui.header.action.failed"),
        message: reason instanceof Error ? reason.message : String(reason),
      });
    }
  };
  const onAddNodeRequest = useEffectEvent(
    /** Runs the lifecycle effect; delegates to openAddNode. No arguments. Returns: void; effect only. Guards: addNodeRequest. */ () => {
      if (addNodeRequest) openAddNode(addNodeRequest.targetPath);
    },
  );

  useEffect(
    /** Runs the lifecycle effect; delegates to onAddNodeRequest. No arguments. Returns: void; effect only. */ () => {
      onAddNodeRequest();
    },
    [addNodeRequest?.id],
  );

  /** Implements submitAddNode within features/Header/Header; delegates to commands.addNode.
   * @param input Validated command input or unknown external data to validate before use.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: commands.addNode(input).
   */
  const submitAddNode = async (input: AddNodeInput): Promise<void> => {
    await commands.addNode(input);
  };

  /** Implements submitVersion within features/Header/Header; delegates to commands.saveVersion.
   * @param input Validated command input or unknown external data to validate before use.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: commands.saveVersion(input).
   */
  const submitVersion = async (input: SaveVersionInput): Promise<void> => {
    await commands.saveVersion(input);
  };

  /** Implements handleLoadVersion within features/Header/Header; delegates to commands.loadVersion.
   * @param index Typed index input.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: commands.loadVersion(index).
   */
  const handleLoadVersion = async (index: number): Promise<void> => {
    await commands.loadVersion(index);
  };

  /** Implements importFile within features/Header/Header; delegates to run.
   * @param file Typed file input.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on fileInputRef.current. Awaited work: run((commands) => commands.importJson(file)). Assignments: fileInputRef.current.value.
   */
  const importFile = async (file: File): Promise<void> => {
    await run(
      /** Runs the run callback; produces commands.importJson(file). Inputs: commands. Returns: void | Promise<void>. */ (
        commands,
      ) => commands.importJson(file),
    );
    if (fileInputRef.current) fileInputRef.current.value = "";
  };
  return {
    onConnectWorkspace,
    onRescanWorkspace,
    onToggleTheme,
    userSettingsCommands,
    t,
    source,
    Title,
    userId,
    nodeCount,
    versionLabel,
    syncStatus,
    diskStatus,
    theme,
    preferences,
    workspaceBound,
    workspaceBusy,
    fileInputRef,
    preferredTargetPath,
    settingsOpen,
    setSettingsOpen,
    addNodeOpen,
    setAddNodeOpen,
    saveVersionOpen,
    setSaveVersionOpen,
    historyOpen,
    setHistoryOpen,
    commands,
    snapshot,
    openAddNode,
    openVersions,
    run,
    submitAddNode,
    submitVersion,
    handleLoadVersion,
    importFile,
  };
}

import {
  exportWorkspaceJson,
  exportWorkspaceMarkdown,
  importWorkspaceJson,
} from "runtime/workspace-transfer-runtime";
