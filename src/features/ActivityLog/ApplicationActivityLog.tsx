import ActivityLog from "components/ActivityLog/ActivityLog";
import styles from "features/ActivityLog/ApplicationActivityLog.module.css";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Renders ApplicationActivityLog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function ApplicationActivityLog(): React.ReactElement {
  const { t } = useTranslation();

  const versionLabel = useApplicationSelector(
    /** Reads state.activity.versionLabel for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.activity.versionLabel,
  );
  const entries = useApplicationSelector(
    /** Reads state.activity.entries for the React subscription without mutating the published snapshot. Inputs: state. Returns: ApplicationActivityEntry[]. */ (
      state,
    ) => state.activity.entries,
  );

  return (
    <section className={styles.panel} aria-labelledby="log-version-title">
      <header className={styles.header}>
        <span id="log-version-title">
          {t("ui.activity.log")}
          {versionLabel} {t("ui.isolated.history")}
        </span>
        <span id="active-memory-tag">
          {versionLabel === "Unloaded"
            ? t("ui.no.active.session")
            : t("ui.value.active", { p0: versionLabel })}
        </span>
      </header>
      <ActivityLog
        id="log-entries"
        className={styles.log}
        entries={entries}
        label={t("ui.value.activity.log", { p0: versionLabel })}
        variant="preview"
        emptyMessage={t("ui.no.activity.recorded.for.the.active.workspace")}
      />
    </section>
  );
}
