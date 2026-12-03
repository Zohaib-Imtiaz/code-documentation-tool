import Badge from "components/Badge/Badge";
import Breadcrumb from "components/Breadcrumb/Breadcrumb";
import Button from "components/Button/Button";
import Icon from "components/Icon/Icon";
import ResizablePane from "components/ResizablePane/ResizablePane";
import {
  getDocumentationPercentage,
  getDocumentationScopeRoot,
  type DocumentationScope,
} from "core/Documentation/Documentation";
import { buildWorkspaceSearchQuery } from "core/WorkspaceFilters/WorkspaceFilters";
import { findWorkspaceTreeNode } from "core/WorkspaceTree/WorkspaceTree";
import Details from "features/Details/Details";
import DocumentationQueue from "features/Documentation/DocumentationQueue";
import DocumentationStatusDialog from "features/Documentation/DocumentationStatusDialog";
import { useDocumentation } from "features/Documentation/use-documentation";
import WorkspaceHealthDialog from "features/Documentation/WorkspaceHealthDialog";
import type { WorkspaceProps } from "features/Workspace/Workspace.d";
import styles from "features/Workspace/Workspace.module.css";
import WorkspaceTree from "features/WorkspaceTree/WorkspaceTree";
import { useMemo, useState } from "react";
import { documentationController } from "runtime/documentation-controller";
import { appendApplicationLog } from "runtime/feedback-controller";
import type { WorkspaceCommands } from "runtime/workspace-commands.d";
import { getWorkspaceRuntime } from "runtime/workspace-runtime";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Renders Workspace using its typed props and shared theme/component contracts; exposes tree semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed WorkspaceProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Workspace({
  onConnectWorkspace,
  onLoadSampleProject,
  commands: providedCommands,
  detailsCommands,
}: WorkspaceProps): React.ReactElement {
  const { t } = useTranslation();

  const [treeElement, setTreeElement] = useState<HTMLElement | null>(null);
  const selectedPath = useApplicationSelector(
    /** Reads state.tree.selectedPath for the React subscription without mutating the published snapshot. Inputs: state. Returns: string | null. */ (
      state,
    ) => state.tree.selectedPath,
  );
  const focusRootPath = useApplicationSelector(
    /** Reads state.tree.focusRootPath for the React subscription without mutating the published snapshot. Inputs: state. Returns: string | null. */ (
      state,
    ) => state.tree.focusRootPath,
  );
  const treeData = useApplicationSelector(
    /** Reads state.tree.treeData for the React subscription without mutating the published snapshot. Inputs: state. Returns: DirectoryNode | null. */ (
      state,
    ) => state.tree.treeData,
  );
  const configuration = useApplicationSelector(
    /** Reads state.workspace.configuration for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceConfiguration. */ (
      state,
    ) => state.workspace.configuration,
  );
  const runtime = providedCommands ? null : getWorkspaceRuntime();
  const commands = useMemo<WorkspaceCommands>(
    /** Runs the memoized useMemo; produces providedCommands ?? ({ selectNode: runtime!.selectNode, toggleFolder: runtime!.toggleFolder, setKeyboardFocus: runtime!.setKeyboardFocus, focusSelectedFolder: …. No arguments. Returns: the projected value described above. */ () =>
      providedCommands ?? {
        selectNode: runtime!.selectNode,
        toggleFolder: runtime!.toggleFolder,
        setKeyboardFocus: runtime!.setKeyboardFocus,
        focusSelectedFolder: runtime!.focusSelectedFolder,
        clearFocusMode: runtime!.clearFocusMode,
        requestDetailsEdit: runtime!.requestDetailsEdit,
        applySearch: runtime!.applySearch,
      },
    [providedCommands, runtime],
  );
  const parts = (selectedPath ?? treeData?.path ?? "").split("/").filter(Boolean);
  const selectedNode = selectedPath ? findWorkspaceTreeNode(treeData, selectedPath) : treeData;
  const documentationRoot = getDocumentationScopeRoot(
    treeData,
    "current",
    selectedPath,
    focusRootPath,
  );
  const documentation = useDocumentation(documentationRoot, configuration);
  const documentationPercentage = documentation.result
    ? getDocumentationPercentage(documentation.result.health)
    : null;

  /** Implements findUndocumented within features/Workspace/Workspace; delegates to getDocumentationScopeRoot, buildWorkspaceSearchQuery, commands.applySearch, documentationController.closeStatus, documentationController.closeWorkspaceHealth.
   * @param scope Typed scope input.
   * @returns No return value; applies the described interaction or side effect.
   */
  const findUndocumented = (scope: DocumentationScope): void => {
    const scopeRoot = getDocumentationScopeRoot(treeData, scope, selectedPath, focusRootPath);
    const query = buildWorkspaceSearchQuery({
      path: scope === "all" ? "" : (scopeRoot?.path ?? ""),
      undocumented: true,
    });
    commands.applySearch?.(query);
    documentationController.closeStatus();
    documentationController.closeWorkspaceHealth();
    appendApplicationLog(`Filtered workspace to undocumented nodes (${scope}).`);
  };

  /** Implements openDocumentationItem within features/Workspace/Workspace; delegates to commands.selectNode, commands.requestDetailsEdit.
   * @param path Root-relative node or asset path used by this operation.
   * @returns No return value; applies the described interaction or side effect.
   */
  const openDocumentationItem = (path: string): void => {
    commands.selectNode?.(path);
    commands.requestDetailsEdit?.();
  };

  return (
    <>
      <nav className={styles.navigation} aria-label={t("ui.workspace.navigation")}>
        <div className={styles.breadcrumb} id="workspace-breadcrumb">
          <Breadcrumb
            items={
              parts.length
                ? parts.map(
                    /** Runs the parts.map; produces { id: path, label: part, current, onSelect: current ? undefined : () => commands.selectNode?.(path) }. Inputs: part, index. Returns: { id: string; label: string; current: boolean; onSelect: (() => void | undefined) | undefined; }. */ (
                      part,
                      index,
                    ) => {
                      const path = parts.slice(0, index + 1).join("/");
                      const current = index === parts.length - 1;
                      return {
                        id: path,
                        label: part,
                        current,
                        onSelect: current
                          ? undefined
                          : /** Runs the local callback; produces commands.selectNode?.(path). No arguments. Returns: void | undefined. */ () =>
                              commands.selectNode?.(path),
                      };
                    },
                  )
                : [{ id: "empty", label: t("ui.no.workspace.loaded.999fed"), current: true }]
            }
            label={t("ui.selected.workspace.path")}
          />
        </div>
        {focusRootPath ? (
          <Badge tone="muted" size="compact" className={styles.focusIndicator} id="focus-indicator">
            {t("ui.focus")} {focusRootPath}
          </Badge>
        ) : null}
        <Button
          startIcon={<Icon name="focus" />}
          size="compact"
          variant="default"
          disabled={!selectedNode || selectedNode.type !== "folder"}
          onClick={
            /** Runs the onClick event/render callback; produces commands?.focusSelectedFolder?.(). No arguments. Returns: void | undefined. */ () =>
              commands?.focusSelectedFolder?.()
          }
        >
          {t("ui.focus.selected")}
        </Button>
        {focusRootPath ? (
          <Button
            startIcon={<Icon name="x" />}
            size="compact"
            variant="default"
            onClick={
              /** Runs the onClick event/render callback; produces commands?.clearFocusMode?.(). No arguments. Returns: void | undefined. */ () =>
                commands?.clearFocusMode?.()
            }
          >
            {t("ui.clear.focus")}
          </Button>
        ) : null}
        <Button
          size="compact"
          variant={
            (documentationPercentage ?? 0) >= 80
              ? "success"
              : (documentationPercentage ?? 0) >= 50
                ? "warning"
                : "danger"
          }
          id="doc-health-badge"
          aria-haspopup="dialog"
          onClick={
            /** Runs the onClick event/render callback; produces documentationController.openStatus(). No arguments. Returns: void; effect only. */ () =>
              documentationController.openStatus()
          }
        >
          {t("ui.docs")}{" "}
          {documentationPercentage === null
            ? documentation.status === "error"
              ? t("ui.unavailable")
              : t("ui.calculating")
            : `${documentationPercentage}%${documentation.refreshing ? (documentation.status === "error" ? t("ui.update.failed") : t("ui.updating")) : ""}`}
        </Button>
        <Button
          startIcon={<Icon name="compass" />}
          size="compact"
          variant="default"
          id="workspace-health-btn"
          aria-haspopup="dialog"
          onClick={
            /** Runs the onClick event/render callback; produces documentationController.openWorkspaceHealth(). No arguments. Returns: void; effect only. */ () =>
              documentationController.openWorkspaceHealth()
          }
        >
          {t("ui.workspace")}
        </Button>
      </nav>

      <main className={styles.workspace}>
        <ResizablePane
          paneRef={setTreeElement}
          rootClassName={styles.treePaneRoot}
          className={styles.treePane}
          id="tree-container"
          role="tree"
          tabIndex={0}
          aria-label={t("ui.workspace.tree")}
          defaultSize={360}
          minSize={240}
          maxSize={560}
          storageKey="directory-visualizer.workspace-explorer-width"
          handleLabel={t("ui.resize.workspace.explorer")}
        >
          {treeElement ? <WorkspaceTree scrollContainer={treeElement} commands={commands} /> : null}
        </ResizablePane>
        <Details
          commands={detailsCommands}
          onConnectWorkspace={onConnectWorkspace}
          onLoadSampleProject={onLoadSampleProject}
        />
        <DocumentationQueue onOpenItem={openDocumentationItem} />
      </main>
      <DocumentationStatusDialog onFindUndocumented={findUndocumented} />
      <WorkspaceHealthDialog
        onFindUndocumented={
          /** Runs the onFindUndocumented event/render callback; produces findUndocumented("all"). No arguments. Returns: void; effect only. */ () =>
            findUndocumented("all")
        }
      />
    </>
  );
}

export type { WorkspaceProps } from "features/Workspace/Workspace.d";
