import Badge from "components/Badge/Badge";
import Card from "components/Card/Card";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { UserPreferenceComparisonProps } from "features/Header/UserPreferenceComparison.d";
import styles from "features/Header/UserPreferenceComparison.module.css";
import { useTranslation } from "shared/localization/use-translation";
import { compareUserPreferences } from "user/preference-comparison";

/** Shows actual persistence and applied values, including first-time and browser-only profiles, using shared feedback surfaces.
 * @param props Current applied settings and their saved-profile provenance.
 * @returns An accessible comparison table and an explicit disk-status message.
 */
export default function UserPreferenceComparison({
  settings,
  profile,
}: UserPreferenceComparisonProps): React.ReactElement {
  const { t, source } = useTranslation();

  /** Localizes built-in preference values while preserving pack names, filenames and paths.
   * @param label The known preference row, rather than arbitrary user content.
   * @param value Saved or applied text from the comparison model.
   * @returns Localized system text or the exact consumer-supplied value.
   */
  const preferenceValue = (label: string, value: string): string =>
    [
      "Interface theme",
      "Worktree icon theme",
      "Inline icon mapping",
      "Confirm rule deletion",
    ].includes(label) || value === "None"
      ? source(value)
      : value;

  const saved = profile?.settings ?? null;
  const diskStatus = profile?.diskStatus ?? "unavailable";
  const diskMessage =
    diskStatus === "saved"
      ? t("settings.disk.profile", { filename: `user_${settings.userId}_settings.json` })
      : diskStatus === "missing"
        ? "No disk profile exists for this user yet. Save User Settings creates it."
        : diskStatus === "error"
          ? "The disk profile could not be read. Its saved values are unavailable; review the recovery message before saving."
          : "No writable workspace is connected. Save User Settings keeps this profile in browser storage; connect a writable workspace to save it on disk.";
  const savedLabel =
    profile?.source === "disk"
      ? "Saved on disk"
      : profile?.source === "browser storage"
        ? "Saved in browser"
        : "Saved settings";
  return (
    <div className={styles.comparison}>
      <StatusMessage tone={diskStatus === "error" ? "warning" : "info"}>
        {source(diskMessage)}
        {!saved
          ? diskStatus === "error"
            ? t("ui.no.readable.saved.settings.are.available")
            : t("ui.this.is.a.first.time.profile.with.no.saved.settings")
          : null}
      </StatusMessage>
      <Card tone="subtle" padding="compact">
        <div
          className={styles.tableViewport}
          tabIndex={0}
          role="region"
          aria-label={t("ui.saved.and.applied.preference.comparison")}
        >
          <table className={styles.table}>
            <caption>
              {t("ui.applied.now.is.what.save.user.settings.will.keep.for.future.use")}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t("ui.setting")}</th>
                <th scope="col">{source(savedLabel)}</th>
                <th scope="col">{t("ui.applied.now")}</th>
              </tr>
            </thead>
            <tbody>
              {compareUserPreferences(settings, saved)
                .filter(
                  /** Omits unused optional pack metadata while always showing changes and the active pack reference. Inputs: row. Returns: visible flag. */ (
                    row,
                  ) =>
                    ![
                      "Pack name",
                      "Pack nickname",
                      "Icon mapping file",
                      "Icon asset path",
                    ].includes(row.label) ||
                    row.applied !== "None" ||
                    (row.saved !== null && row.saved !== "None"),
                )
                .map(
                  /** Renders one saved/applied field without promoting labels to buttons. Inputs: row. Returns: table row. */ (
                    row,
                  ) => (
                    <tr key={row.label}>
                      <th scope="row">{source(row.label)}</th>
                      <td>
                        {row.saved === null
                          ? t("ui.not.saved.yet")
                          : preferenceValue(row.label, row.saved)}
                      </td>
                      <td>
                        <div className={styles.applied}>
                          <span>{preferenceValue(row.label, row.applied)}</span>
                          {row.changed ? (
                            <Badge tone="warning" size="compact">
                              {saved ? t("ui.changed") : t("ui.new")}
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ),
                )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
