import Button from "components/Button/Button";
import Dialog from "components/Dialog/Dialog";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import StatusMessage from "components/StatusMessage/StatusMessage";
import TextArea from "components/TextArea/TextArea";
import styles from "features/Header/Header.module.css";
import type { SaveVersionDialogProps } from "features/Header/SaveVersionDialog.d";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

/** Renders SaveVersionDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed SaveVersionDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function SaveVersionDialog({
  open,
  onClose,
  onSubmit,
}: SaveVersionDialogProps): React.ReactElement {
  const { t } = useTranslation();

  const intentRef = useRef<HTMLInputElement>(null);
  const [intent, setIntent] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  useEffect(
    /** Runs the lifecycle effect; completes the local control-flow step. No arguments. Returns: void; effect only. Guards: open. */ () => {
      if (open) {
        setIntent("");
        setDone("");
        setBusy(false);
        setError("");
      }
    },
    [open],
  );

  /** Implements submit within features/Header/SaveVersionDialog; delegates to onSubmit, intent.trim, done.trim, onClose, String.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on pending.current. Awaited work: onSubmit({ intent: intent.trim(), done: done.trim() }). Assignments: pending.current.
   */
  const submit = async (): Promise<void> => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await onSubmit({ intent: intent.trim(), done: done.trim() });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to onClose. Inputs: next. Returns: void; effect only. Guards: !next && !busy. */ (
          next,
        ) => {
          if (!next && !busy) onClose();
        }
      }
      title={t("ui.save.new.version.snapshot")}
      description={t(
        "ui.record.optional.release.notes.for.what.you.intended.and.what.was.completed",
      )}
      initialFocus={intentRef}
      size="medium"
    >
      <div className={styles.dialogBody}>
        {error ? (
          <StatusMessage tone="error" live="assertive">
            {error}
          </StatusMessage>
        ) : null}
        <Field label={t("ui.intended.goal.optional")}>
          {
            /** Runs the local callback; produces <Input ref={intentRef} id={controlId} value={intent} onChange={(event) => setIntent(event.target.value)} placeholder="e.g. Updated folder arrows and custom ico…. Inputs: props. Returns: Element. */ ({
              controlId,
            }) => (
              <Input
                ref={intentRef}
                id={controlId}
                value={intent}
                onChange={
                  /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. */ (
                    event,
                  ) => setIntent(event.target.value)
                }
                placeholder={t("ui.e.g.updated.folder.arrows.and.custom.icon.themes")}
              />
            )
          }
        </Field>
        <Field label={t("ui.summary.of.done.optional")}>
          {
            /** Runs the local callback; produces <TextArea id={controlId} value={done} onChange={(event) => setDone(event.target.value)} placeholder="e.g. Synced directory model and persisted theme settings" …. Inputs: props. Returns: Element. */ ({
              controlId,
            }) => (
              <TextArea
                id={controlId}
                value={done}
                onChange={
                  /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. */ (
                    event,
                  ) => setDone(event.target.value)
                }
                placeholder={t("ui.e.g.synced.directory.model.and.persisted.theme.settings")}
              />
            )
          }
        </Field>
        <div className={styles.dialogActions}>
          <Button onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          <Button
            variant="success"
            loading={busy}
            onClick={
              /** Runs the onClick event/render callback; produces void submit(). No arguments. Returns: undefined. */ () =>
                void submit()
            }
          >
            {t("ui.save.snapshot.persist")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
