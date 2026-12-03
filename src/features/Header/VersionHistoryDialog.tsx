import ActivityLog from "components/ActivityLog/ActivityLog";
import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Dialog from "components/Dialog/Dialog";
import EmptyState from "components/EmptyState/EmptyState";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Field from "components/Field/Field";
import Icon from "components/Icon/Icon";
import Select from "components/Select/Select";
import Statistic from "components/Statistic/Statistic";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { VersionComparison } from "features/Header/Header.d";
import styles from "features/Header/Header.module.css";
import { compareVersions } from "features/Header/version-comparison";
import VersionActivityDialog from "features/Header/VersionActivityDialog";
import VersionComparisonSections from "features/Header/VersionComparisonSections";
import type { VersionHistoryDialogProps } from "features/Header/VersionHistoryDialog.d";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

const EMPTY_COMPARISON: VersionComparison = {
  added: [],
  removed: [],
  moved: [],
  documentation: [],
  layers: [],
  contentTags: [],
  nodeTypes: [],
};

/** Renders VersionHistoryDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed VersionHistoryDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function VersionHistoryDialog({
  open,
  snapshot,
  onClose,
  onLoadVersion,
}: VersionHistoryDialogProps): React.ReactElement {
  const { t } = useTranslation();

  const activeIndex = snapshot.versions.length
    ? Math.max(0, Math.min(snapshot.currentVersionIndex, snapshot.versions.length - 1))
    : -1;
  const [selectedIndex, setSelectedIndex] = useState(activeIndex);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(
    activeIndex < 0 ? null : activeIndex,
  );
  const [activityIndex, setActivityIndex] = useState<number | null>(null);
  const [compareA, setCompareA] = useState(0);
  const [compareB, setCompareB] = useState(0);
  const [showComparison, setShowComparison] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  useEffect(
    /** Runs the lifecycle effect; delegates to Math.max, Math.min. No arguments. Returns: void; effect only. Guards: !open. */ () => {
      if (!open) {
        setActivityIndex(null);
        setExpandedIndex(null);
        return;
      }
      const active = snapshot.versions.length
        ? Math.max(0, Math.min(snapshot.currentVersionIndex, snapshot.versions.length - 1))
        : -1;
      setSelectedIndex(active);
      setExpandedIndex(active < 0 ? null : active);
      setCompareA(Math.max(0, active - 1));
      setCompareB(Math.max(0, active));
      setShowComparison(false);
      setBusy(false);
    },
    [open, snapshot.currentVersionIndex, snapshot.versions],
  );

  const selected = snapshot.versions[selectedIndex];
  const activityVersion =
    activityIndex === null ? null : (snapshot.versions[activityIndex] ?? null);
  // Sort a presentation copy numerically; restored workspaces may provide history in a different order.
  const versionEntries = useMemo(
    /** Pairs snapshots with unchanged storage indices and returns a separate descending version presentation. No arguments. Returns: ordered version/index pairs; never mutates history. */ () =>
      snapshot.versions
        .map(
          /** Retains the canonical storage index for restoration and full activity lookup. Inputs: version, index. Returns: a presentation entry. */ (
            version,
            index,
          ) => ({ version, index }),
        )
        .sort(
          /** Compares numeric version labels descending, so v10 appears before v2 rather than following lexical order. Inputs: left and right presentation entries. Returns: sort order; equal labels use the later storage index first. */ (
            left,
            right,
          ) =>
            right.version.versionLabel.localeCompare(left.version.versionLabel, "en", {
              numeric: true,
            }) || right.index - left.index,
        ),
    [snapshot.versions],
  );
  const versionOptions = versionEntries.map(
    /** Projects newest-first entries into comparison options while keeping each original storage index as its value. Inputs: entry containing version and index. Returns: an option for that snapshot. */ ({
      version,
      index,
    }) => ({ value: index, label: version.versionLabel }),
  );
  const comparison = useMemo(
    /** Runs the memoized useMemo; produces showComparison && snapshot.versions[compareA] && snapshot.versions[compareB] ? compareVersions(snapshot.versions[compareA], snapshot.versions[compareB]) : EMPT…. No arguments. Returns: VersionComparison. */ () =>
      showComparison && snapshot.versions[compareA] && snapshot.versions[compareB]
        ? compareVersions(snapshot.versions[compareA], snapshot.versions[compareB])
        : EMPTY_COMPARISON,
    [compareA, compareB, showComparison, snapshot.versions],
  );

  const comparisonStats = [
    { label: t("ui.added"), count: comparison.added.length, color: "var(--dv-comparison-added)" },
    {
      label: t("ui.removed"),
      count: comparison.removed.length,
      color: "var(--dv-comparison-removed)",
    },
    {
      label: t("ui.moved.renamed"),
      count: comparison.moved.length,
      color: "var(--dv-comparison-moved)",
    },
    {
      label: t("ui.documentation"),
      count: comparison.documentation.length,
      color: "var(--dv-comparison-documentation)",
    },
    { label: t("ui.layers"), count: comparison.layers.length, color: "var(--dv-comparison-layer)" },
    {
      label: t("ui.content.tags.c25b4d"),
      count: comparison.contentTags.length,
      color: "var(--dv-comparison-tags)",
    },
    {
      label: t("ui.node.types"),
      count: comparison.nodeTypes.length,
      color: "var(--dv-comparison-type)",
    },
  ];

  /** Loads the chosen version once and closes on success; rejection displays an inline error while retaining the history dialog and current worktree.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on selectedIndex < 0 || pending.current. Awaited work: onLoadVersion(selectedIndex). Assignments: pending.current.
   */
  const loadSelected = async (): Promise<void> => {
    if (selectedIndex < 0 || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await onLoadVersion(selectedIndex);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={
          /** Runs the onOpenChange event/render callback; delegates to onClose. Inputs: next. Returns: void; effect only. Guards: !next && !busy && activityIndex === null. */ (
            next,
          ) => {
            if (!next && !busy && activityIndex === null) onClose();
          }
        }
        title={t("ui.version.history.snapshots")}
        description={t(
          "ui.inspect.version.intent.and.color.coded.activity.without.changing.the.active.work",
        )}
        size="wide"
      >
        <div className={styles.dialogBody}>
          {error ? (
            <StatusMessage tone="error" live="assertive">
              {error} {t("ui.your.current.worktree.is.retained.retry.loading")}
            </StatusMessage>
          ) : null}
          <div className={styles.historyLayout}>
            <Card
              as="section"
              tone="subtle"
              padding="compact"
              className={styles.historyColumn}
              aria-label={t("ui.version.list")}
            >
              <div className={styles.versionTop}>
                <h3>{t("ui.version.list.de2ab7")}</h3>
                <Badge tone="muted">
                  {selected
                    ? `${selected.versionLabel}${selectedIndex === snapshot.currentVersionIndex ? t("ui.active") : ""}`
                    : t("ui.no.selection")}
                </Badge>
              </div>
              <div className={styles.versionList}>
                {versionEntries.length ? (
                  versionEntries.map(
                    /** Renders a newest-first presentation entry with its original restoration index; produces <ExpandableCard key={`${version.versionLabel}-${index}`} tone="panel" layout="stacked" bodyTone="subtle" state={chosen ? "selected" : "de…. Inputs: version, index. Returns: Element. */ ({
                      version,
                      index,
                    }) => {
                      const logs = version.logs ?? [];
                      const active = index === snapshot.currentVersionIndex;
                      const chosen = index === selectedIndex;
                      return (
                        <ExpandableCard
                          key={`${version.versionLabel}-${index}`}
                          tone="panel"
                          layout="stacked"
                          bodyTone="subtle"
                          state={chosen ? "selected" : "default"}
                          expanded={expandedIndex === index}
                          onExpandedChange={
                            /** Handles onExpandedChange for the owning control through the supplied state/callback contract. Inputs: next. Returns: void; effect only. */ (
                              next,
                            ) => {
                              setSelectedIndex(index);
                              setExpandedIndex(next ? index : null);
                            }
                          }
                          title={
                            <>
                              <span className={styles.versionTop}>
                                <span>
                                  <strong>{version.versionLabel}</strong>
                                  {active ? (
                                    <span className={styles.activeVersion}>
                                      {t("ui.active.923406")}
                                    </span>
                                  ) : null}
                                </span>
                                <span className={styles.versionMeta}>{version.timestamp}</span>
                              </span>
                              {version.intent ? (
                                <span className={styles.versionMeta}>
                                  <b>{t("ui.intent")}</b> {version.intent}
                                </span>
                              ) : null}
                              {version.done ? (
                                <span className={styles.versionMeta}>
                                  <b>{t("ui.done")}</b> {version.done}
                                </span>
                              ) : null}
                            </>
                          }
                        >
                          <div className={styles.versionActivityBlock}>
                            <div className={styles.activityHeading}>
                              <strong>{t("ui.activity.log.315dfb")}</strong>
                              <span>
                                {logs.length} {logs.length === 1 ? t("ui.entry") : t("ui.entries")}
                              </span>
                            </div>
                            <ActivityLog
                              entries={logs}
                              limit={5}
                              variant="preview"
                              label={t("ui.value.activity.preview", { p0: version.versionLabel })}
                              emptyMessage={t("ui.no.activity.recorded.for.this.version")}
                            />
                            <div className={styles.activityPreviewNote}>
                              {t("ui.showing.up.to.5.entries.or.200px.of.activity")}
                            </div>
                            <Button
                              size="compact"
                              variant="secondary"
                              block
                              disabled={!logs.length}
                              onClick={
                                /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                                  setActivityIndex(index)
                              }
                            >
                              {t("ui.view.activity.log")}
                              {logs.length})
                            </Button>
                          </div>
                        </ExpandableCard>
                      );
                    },
                  )
                ) : (
                  <span className={styles.versionMeta}>
                    {t("ui.no.versions.available.connect.a.workspace.or.load.the.sample.project")}
                  </span>
                )}
              </div>
              <div className={styles.dialogActions}>
                <Button onClick={onClose}>{t("ui.close")}</Button>
                <Button
                  variant="primary"
                  loading={busy}
                  disabled={!selected}
                  onClick={
                    /** Runs the onClick event/render callback; produces void loadSelected(). No arguments. Returns: undefined. */ () =>
                      void loadSelected()
                  }
                >
                  {t("ui.load.selected.version")}
                </Button>
              </div>
            </Card>

            <Card
              as="section"
              tone="subtle"
              padding="compact"
              className={`${styles.historyColumn} ${styles.compareColumn}`}
              aria-label={t("ui.compare.versions")}
            >
              <h3>{t("ui.compare.versions.576e5c")}</h3>
              <div className={styles.compareControls}>
                <Field labelBehavior="caption" label={t("ui.from")}>
                  {
                    /** Runs the local callback; produces <Select {...controlProps} options={versionOptions} value={compareA} onValueChange={(value) => { setCompareA(value ?? 0); setShowComparison(false); }} aria-labe…. Inputs: props. Returns: Element. */ ({
                      controlProps,
                    }) => (
                      <Select
                        {...controlProps}
                        options={versionOptions}
                        value={compareA}
                        onValueChange={
                          /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                            value,
                          ) => {
                            setCompareA(value ?? 0);
                            setShowComparison(false);
                          }
                        }
                        aria-label={t("ui.compare.from.version")}
                      />
                    )
                  }
                </Field>
                <span className={styles.compareDirection} aria-hidden="true">
                  <Icon name="chevron-right" size={14} />
                </span>
                <Field labelBehavior="caption" label={t("ui.to")}>
                  {
                    /** Runs the local callback; produces <Select {...controlProps} options={versionOptions} value={compareB} onValueChange={(value) => { setCompareB(value ?? 0); setShowComparison(false); }} aria-labe…. Inputs: props. Returns: Element. */ ({
                      controlProps,
                    }) => (
                      <Select
                        {...controlProps}
                        options={versionOptions}
                        value={compareB}
                        onValueChange={
                          /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                            value,
                          ) => {
                            setCompareB(value ?? 0);
                            setShowComparison(false);
                          }
                        }
                        aria-label={t("ui.compare.to.version")}
                      />
                    )
                  }
                </Field>
                <Button
                  className={styles.compareButton}
                  variant="secondary"
                  disabled={snapshot.versions.length < 2}
                  onClick={
                    /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                      setShowComparison(true)
                  }
                >
                  {t("ui.compare")}
                </Button>
              </div>
              {showComparison ? (
                <Card
                  as="div"
                  tone="plain"
                  padding="none"
                  animation="fade"
                  className={styles.comparisonResults}
                  aria-live="polite"
                >
                  <Card tone="panel" padding="compact" className={styles.comparisonHeading}>
                    <strong>{snapshot.versions[compareA]?.versionLabel}</strong>
                    <span aria-hidden="true">→</span>
                    <strong>{snapshot.versions[compareB]?.versionLabel}</strong>
                  </Card>
                  <div className={styles.compareSummary}>
                    {comparisonStats.map(
                      /** Runs the comparisonStats.map; produces <Statistic size="compact" color={stat.color} value={stat.count} label={stat.label} key={stat.label} />. Inputs: stat. Returns: Element. */ (
                        stat,
                      ) => (
                        <Statistic
                          size="compact"
                          color={stat.color}
                          value={stat.count}
                          label={stat.label}
                          key={stat.label}
                        />
                      ),
                    )}
                  </div>
                  <VersionComparisonSections
                    key={`${compareA}-${compareB}`}
                    comparison={comparison}
                  />
                </Card>
              ) : (
                <EmptyState
                  className={styles.comparisonEmpty}
                  title={t("ui.no.comparison.yet")}
                  description={t(
                    "ui.select.two.versions.and.compare.them.without.changing.the.active.workspace",
                  )}
                />
              )}
            </Card>
          </div>
        </div>
      </Dialog>
      <VersionActivityDialog
        open={activityIndex !== null}
        version={activityVersion}
        onClose={
          /** Handles onClose for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
            setActivityIndex(null)
        }
      />
    </>
  );
}
