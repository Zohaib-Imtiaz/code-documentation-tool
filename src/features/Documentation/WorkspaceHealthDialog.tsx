import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Dialog from "components/Dialog/Dialog";
import Progress from "components/Progress/Progress";
import Statistic from "components/Statistic/Statistic";
import {
  getDocumentationPercentage,
  getDocumentationStatus,
} from "core/Documentation/Documentation";
import styles from "features/Documentation/Documentation.module.css";
import DocumentationLoading from "features/Documentation/DocumentationLoading";
import { useDocumentation } from "features/Documentation/use-documentation";
import type { WorkspaceHealthDialogProps } from "features/Documentation/WorkspaceHealthDialog.d";
import { documentationController } from "runtime/documentation-controller";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Renders WorkspaceHealthDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed WorkspaceHealthDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
export default function WorkspaceHealthDialog({
  onFindUndocumented,
}: WorkspaceHealthDialogProps): React.ReactElement | null {
  const open = useApplicationSelector(
    /** Reads state.documentation.workspaceHealthOpen for the React subscription without mutating the published snapshot. Inputs: state. Returns: boolean. */ (
      state,
    ) => state.documentation.workspaceHealthOpen,
  );
  return open ? <WorkspaceHealthDialogContent onFindUndocumented={onFindUndocumented} /> : null;
}

/** Renders WorkspaceHealthDialogContent using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed WorkspaceHealthDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
function WorkspaceHealthDialogContent({
  onFindUndocumented,
}: WorkspaceHealthDialogProps): React.ReactElement | null {
  const { t } = useTranslation();

  const tree = useApplicationSelector(
    /** Reads state.tree for the React subscription without mutating the published snapshot. Inputs: state. Returns: TreeUiState. */ (
      state,
    ) => state.tree,
  );
  const configuration = useApplicationSelector(
    /** Reads state.workspace.configuration for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceConfiguration. */ (
      state,
    ) => state.workspace.configuration,
  );
  const documentation = useDocumentation(tree.treeData, configuration);
  const stats = documentation.result?.health ?? {
    total: 0,
    described: 0,
    purposeful: 0,
    tagged: 0,
    contentTagged: 0,
    unassigned: 0,
    generatedDescription: 0,
    generatedPurpose: 0,
  };
  const percentage = getDocumentationPercentage(stats);
  const status = getDocumentationStatus(stats);
  return (
    <Dialog
      open={true}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to documentationController.closeWorkspaceHealth. Inputs: open. Returns: void; effect only. Guards: !open. */ (
          open,
        ) => {
          if (!open) documentationController.closeWorkspaceHealth();
        }
      }
      title={t("ui.workspace.health")}
      description={t(
        "ui.structural.health.of.the.current.in.memory.workspace.including.tagging.and.docum",
      )}
    >
      {documentation.refreshing ? (
        <DocumentationLoading
          root={tree.treeData}
          configuration={configuration}
          snapshot={documentation}
        />
      ) : null}
      {!documentation.result ? (
        <DocumentationLoading
          root={tree.treeData}
          configuration={configuration}
          snapshot={documentation}
        />
      ) : (
        <>
          <div className={styles.statsGrid}>
            <Statistic value={stats.total} label={t("ui.total.nodes")} />
            <Statistic value={Object.keys(configuration.layers).length} label={t("ui.layers")} />
            <Statistic
              value={Object.keys(configuration.contentTags).length}
              label={t("ui.content.tags.c25b4d")}
            />
            <Statistic
              value={`${percentage}%`}
              label={t("ui.documentation")}
              tone={percentage >= 80 ? "success" : percentage >= 50 ? "warning" : "danger"}
            />
            <Statistic
              value={stats.unassigned}
              label={t("ui.unassigned.layers")}
              tone={stats.unassigned ? "warning" : "success"}
            />
            <Statistic
              value={Math.max(0, stats.total - stats.contentTagged)}
              label={t("ui.untagged.nodes")}
              tone={stats.total - stats.contentTagged > 0 ? "warning" : "success"}
            />
          </div>
          <Card as="article" tone="subtle" padding="compact" className={styles.statusCard}>
            <div className={styles.cardHeader}>
              <strong>
                {t("ui.status")} {status}
              </strong>
              <Badge
                tone={
                  status === "Healthy"
                    ? "success"
                    : status === "Needs attention"
                      ? "warning"
                      : "danger"
                }
                size="compact"
              >
                {status}
              </Badge>
            </div>
            <p className={styles.muted}>
              {tree.treeData
                ? t("ui.workspace.root.value", { p0: tree.treeData.path })
                : t("ui.no.workspace.loaded")}
            </p>
            <Progress value={percentage} label={t("ui.workspace.documentation.coverage")} />
          </Card>
        </>
      )}
      <div className={styles.dialogActions}>
        <Button
          onClick={
            /** Runs the onClick event/render callback; produces documentationController.closeWorkspaceHealth(). No arguments. Returns: void; effect only. */ () =>
              documentationController.closeWorkspaceHealth()
          }
        >
          {t("ui.close")}
        </Button>
        <Button
          variant="secondary"
          onClick={
            /** Runs the onClick event/render callback; produces documentationController.openQueue("all"). No arguments. Returns: void; effect only. */ () =>
              documentationController.openQueue("all")
          }
        >
          {t("ui.open.queue")}
        </Button>
        <Button variant="primary" disabled={!tree.treeData} onClick={onFindUndocumented}>
          {t("ui.find.undocumented")}
        </Button>
      </div>
    </Dialog>
  );
}

export type { WorkspaceHealthDialogProps } from "features/Documentation/WorkspaceHealthDialog.d";
