import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Checkbox from "components/Checkbox/Checkbox";
import Dialog from "components/Dialog/Dialog";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import styles from "features/Workspace/WorkspaceDialogs.module.css";
import type { Props } from "features/Workspace/WorkspaceRescanModal.d";
import { useEffect, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

/** Renders WorkspaceRescanModal using its typed props and shared theme/component contracts; exposes region semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed Props fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function WorkspaceRescanModal({
  open,
  detail,
  onClose,
  onRebuild,
  onApply,
}: Props): React.ReactElement {
  const { t } = useTranslation();

  const [scanExcludes, setScanExcludes] = useState("");
  const [parseGitignore, setParseGitignore] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(
    /** Runs the lifecycle effect; completes the local control-flow step. No arguments. Returns: void; effect only. Guards: detail. */ () => {
      if (detail) {
        setScanExcludes(detail.scanExcludes);
        setParseGitignore(detail.parseGitignore);
      }
    },
    [detail],
  );

  /** Implements rebuild within features/Workspace/WorkspaceRescanModal; delegates to onRebuild.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: onRebuild({ scanExcludes, parseGitignore }).
   */
  const rebuild = async (): Promise<void> => {
    setBusy(true);
    try {
      await onRebuild({ scanExcludes, parseGitignore });
    } finally {
      setBusy(false);
    }
  };
  const diff = detail?.diff ?? { added: [], removed: [], moved: [], typeChanged: [] };
  const empty =
    !diff.added.length && !diff.removed.length && !diff.moved.length && !diff.typeChanged.length;
  return (
    <Dialog
      open={open && Boolean(detail)}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to onClose. Inputs: next. Returns: void; effect only. Guards: !next && !busy. */ (
          next,
        ) => {
          if (!next && !busy) onClose();
        }
      }
      title={t("ui.rescan.workspace.synchronization")}
      description={t(
        "ui.review.local.filesystem.differences.before.applying.them.to.the.in.memory.worktr",
      )}
      initialFocus="close"
    >
      <div className={styles.body}>
        <Card tone="subtle" padding="compact" className={styles.settings}>
          <Field label={t("ui.exclude.patterns")}>
            {
              /** Runs the local callback; produces <Input id={controlId} value={scanExcludes} onChange={(event) => setScanExcludes(event.currentTarget.value)} />. Inputs: props. Returns: Element. */ ({
                controlId,
              }) => (
                <Input
                  id={controlId}
                  value={scanExcludes}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => setScanExcludes(event.currentTarget.value)
                  }
                />
              )
            }
          </Field>
          <Checkbox
            label={t("ui.automatically.parse.gitignore")}
            checked={parseGitignore}
            onChange={
              /** Handles onChange for the owning control by capturing the checked value before updating state. Inputs: event. Returns: void; effect only. */ (
                event,
              ) => setParseGitignore(event.currentTarget.checked)
            }
          />
          <div>
            <Button
              size="compact"
              variant="secondary"
              loading={busy}
              onClick={
                /** Runs the onClick event/render callback; produces void rebuild(). No arguments. Returns: undefined. */ () =>
                  void rebuild()
              }
            >
              {t("ui.re.scan.workspace.files")}
            </Button>
          </div>
        </Card>
        <div
          className={styles.diff}
          role="region"
          aria-label={t("ui.workspace.synchronization.differences")}
        >
          {empty ? (
            <span className={styles.muted}>{t("ui.workspace.file.tree.is.up.to.date")}</span>
          ) : (
            <>
              {diff.moved.map(
                /** Runs the diff.moved.map; produces <span className={styles.changed} key={`${item.from}:${item.to}`}>↔ {item.from} → {item.to}</span>. Inputs: item. Returns: Element. */ (
                  item,
                ) => (
                  <span className={styles.changed} key={`${item.from}:${item.to}`}>
                    ↔ {item.from} → {item.to}
                  </span>
                ),
              )}
              {diff.added.map(
                /** Runs the diff.added.map; produces <span className={styles.added} key={`a:${path}`}>+ {path}</span>. Inputs: path. Returns: Element. */ (
                  path,
                ) => (
                  <span className={styles.added} key={`a:${path}`}>
                    + {path}
                  </span>
                ),
              )}
              {diff.removed.map(
                /** Runs the diff.removed.map; produces <span className={styles.removed} key={`r:${path}`}>− {path}</span>. Inputs: path. Returns: Element. */ (
                  path,
                ) => (
                  <span className={styles.removed} key={`r:${path}`}>
                    − {path}
                  </span>
                ),
              )}
              {diff.typeChanged.map(
                /** Runs the diff.typeChanged.map; produces <span className={styles.changed} key={`t:${item.path}`}>~ {item.path}: {item.from} → {item.to}</span>. Inputs: item. Returns: Element. */ (
                  item,
                ) => (
                  <span className={styles.changed} key={`t:${item.path}`}>
                    ~ {item.path}: {item.from} → {item.to}
                  </span>
                ),
              )}
            </>
          )}
        </div>
        <p className={styles.intro}>
          {t("ui.applying.updates.the.in.memory.tree.and.preserves.notes.for.unchanged.or.uniquel")}
        </p>
        <div className={styles.actions}>
          <Button onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          <Button variant="primary" onClick={onApply} disabled={busy}>
            {t("ui.apply.sync")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
