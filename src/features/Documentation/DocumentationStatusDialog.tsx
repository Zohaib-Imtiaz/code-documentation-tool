import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Dialog from "components/Dialog/Dialog";
import Progress from "components/Progress/Progress";
import Statistic from "components/Statistic/Statistic";
import {
  getDocumentationPercentage,
  getDocumentationScopeRoot,
  type DocumentationScope,
} from "core/Documentation/Documentation";
import styles from "features/Documentation/Documentation.module.css";
import DocumentationLoading from "features/Documentation/DocumentationLoading";
import type { DocumentationScopeCardProps } from "features/Documentation/DocumentationScopeCard.d";
import type { DocumentationStatusDialogProps } from "features/Documentation/DocumentationStatusDialog.d";
import { useDocumentation } from "features/Documentation/use-documentation";
import { documentationController } from "runtime/documentation-controller";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

const SCOPES: Array<{ scope: DocumentationScope; title: string }> = [
  { scope: "current", title: "Current Directory" },
  { scope: "focused", title: "Focused Directory" },
  { scope: "all", title: "Entire Workspace" },
];

/** Renders DocumentationStatusDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DocumentationStatusDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
export default function DocumentationStatusDialog({
  onFindUndocumented,
}: DocumentationStatusDialogProps): React.ReactElement | null {
  const open = useApplicationSelector(
    /** Reads state.documentation.statusOpen for the React subscription without mutating the published snapshot. Inputs: state. Returns: boolean. */ (
      state,
    ) => state.documentation.statusOpen,
  );
  return open ? <DocumentationStatusDialogContent onFindUndocumented={onFindUndocumented} /> : null;
}

/** Renders DocumentationStatusDialogContent using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DocumentationStatusDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
function DocumentationStatusDialogContent({
  onFindUndocumented,
}: DocumentationStatusDialogProps): React.ReactElement | null {
  const { t, source } = useTranslation();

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
  return (
    <Dialog
      open={true}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to documentationController.closeStatus. Inputs: open. Returns: void; effect only. Guards: !open. */ (
          open,
        ) => {
          if (!open) documentationController.closeStatus();
        }
      }
      title={t("ui.documentation.status")}
      description={t(
        "ui.coverage.is.shown.independently.for.the.current.directory.focused.directory.and.",
      )}
      size="large"
    >
      <div className={styles.scopeList}>
        {SCOPES.map(
          /** Runs the SCOPES.map; produces <DocumentationScopeCard key={scope} scope={scope} title={source(title)} root={getDocumentationScopeRoot(tree.treeData, scope, tree.selectedPath, tree.focusRootPath)} c…. Inputs: props. Returns: Element. */ ({
            scope,
            title,
          }) => (
            <DocumentationScopeCard
              key={scope}
              scope={scope}
              title={source(title)}
              root={getDocumentationScopeRoot(
                tree.treeData,
                scope,
                tree.selectedPath,
                tree.focusRootPath,
              )}
              configuration={configuration}
              onFindUndocumented={onFindUndocumented}
            />
          ),
        )}
      </div>
      <div className={styles.dialogActions}>
        <Button
          onClick={
            /** Runs the onClick event/render callback; produces documentationController.closeStatus(). No arguments. Returns: void; effect only. */ () =>
              documentationController.closeStatus()
          }
        >
          {t("ui.close")}
        </Button>
        <Button
          variant="primary"
          onClick={
            /** Runs the onClick event/render callback; produces documentationController.openQueue("all"). No arguments. Returns: void; effect only. */ () =>
              documentationController.openQueue("all")
          }
        >
          {t("ui.open.workspace.queue")}
        </Button>
      </div>
    </Dialog>
  );
}

export type { DocumentationStatusDialogProps } from "features/Documentation/DocumentationStatusDialog.d";

/** Renders DocumentationScopeCard using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DocumentationScopeCardProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on !root; !documentation.result.
 */
function DocumentationScopeCard({
  root,
  configuration,
  scope,
  title,
  onFindUndocumented,
}: DocumentationScopeCardProps): React.ReactElement {
  const { t, source } = useTranslation();

  const documentation = useDocumentation(root, configuration);

  if (!root)
    return (
      <Card as="article" tone="subtle" padding="compact" key={scope}>
        <div className={styles.cardHeader}>
          <strong>{source(title)}</strong>
        </div>
        <p className={styles.muted}>
          {scope === "focused" ? t("ui.no.focus.mode.is.active") : t("ui.no.workspace.is.loaded")}
        </p>
      </Card>
    );
  if (!documentation.result)
    return (
      <Card as="article" tone="subtle" padding="compact">
        <strong>{source(title)}</strong>
        <DocumentationLoading root={root} configuration={configuration} snapshot={documentation} />
      </Card>
    );
  const stats = documentation.result.health;
  const percentage = getDocumentationPercentage(stats);
  const generated = stats.generatedDescription + stats.generatedPurpose;
  const undocumented = Math.max(
    0,
    stats.total * 2 - stats.described - stats.purposeful - generated,
  );
  return (
    <Card as="article" tone="subtle" padding="compact" key={scope}>
      {documentation.refreshing ? (
        <DocumentationLoading root={root} configuration={configuration} snapshot={documentation} />
      ) : null}
      <div className={styles.cardHeader}>
        <div>
          <strong>{source(title)}</strong>
          <div className={styles.path}>{root.path}</div>
        </div>
        <Badge
          tone={percentage >= 80 ? "success" : percentage >= 50 ? "warning" : "danger"}
          size="compact"
        >
          {percentage}%
        </Badge>
      </div>
      <Progress value={percentage} label={t("ui.value.documentation.coverage", { p0: title })} />
      <div className={styles.stats}>
        <Statistic value={stats.total} label={t("ui.nodes")} />
        <Statistic value={stats.described} label={t("ui.descriptions")} />
        <Statistic value={stats.purposeful} label={t("ui.purposes")} />
        <Statistic value={generated} label={t("ui.generated")} tone="warning" />
        <Statistic
          value={undocumented}
          label={t("ui.undocumented")}
          tone={undocumented ? "danger" : "success"}
        />
      </div>
      <div className={styles.cardActions}>
        <Button
          size="compact"
          variant="secondary"
          onClick={
            /** Runs the onClick event/render callback; produces documentationController.openQueue(scope). No arguments. Returns: void; effect only. */ () =>
              documentationController.openQueue(scope)
          }
        >
          {t("ui.open.queue")}
        </Button>
        <Button
          size="compact"
          onClick={
            /** Runs the onClick event/render callback; produces onFindUndocumented(scope). No arguments. Returns: void; effect only. */ () =>
              onFindUndocumented(scope)
          }
        >
          {t("ui.find.undocumented")}
        </Button>
      </div>
    </Card>
  );
}
