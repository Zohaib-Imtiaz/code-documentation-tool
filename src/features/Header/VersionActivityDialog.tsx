import ActivityLog from "components/ActivityLog/ActivityLog";
import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Dialog from "components/Dialog/Dialog";
import styles from "features/Header/Header.module.css";
import type { VersionActivityDialogProps } from "features/Header/VersionActivityDialog.d";
import { useTranslation } from "shared/localization/use-translation";

/** Renders VersionActivityDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed VersionActivityDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function VersionActivityDialog({
  open,
  version,
  onClose,
}: VersionActivityDialogProps): React.ReactElement {
  const { t } = useTranslation();

  const logs = version?.logs ?? [];
  return (
    <Dialog
      open={open}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to onClose. Inputs: next. Returns: void; effect only. Guards: !next. */ (
          next,
        ) => {
          if (!next) onClose();
        }
      }
      title={t("ui.value.full.activity.log", { p0: version?.versionLabel ?? "Version" })}
      description={t("ui.complete.date.time.user.and.event.history.for.this.snapshot")}
      initialFocus="close"
      size="large"
    >
      <div className={styles.dialogBody}>
        <div className={styles.activityDialogSummary}>
          <Badge tone="primary">
            {logs.length} {logs.length === 1 ? t("ui.entry") : t("ui.entries")}
          </Badge>
          <span>{version?.timestamp ?? ""}</span>
        </div>
        <ActivityLog
          entries={logs}
          variant="full"
          label={t("ui.value.full.activity.log.729ba8", { p0: version?.versionLabel ?? "Version" })}
          emptyMessage={t("ui.no.activity.recorded.for.this.version")}
        />
        <div className={styles.dialogActions}>
          <Button onClick={onClose}>{t("ui.close.activity.log")}</Button>
        </div>
      </div>
    </Dialog>
  );
}
