import Button from "components/Button/Button";
import Checkbox from "components/Checkbox/Checkbox";
import { AlertDialog } from "components/Dialog/Dialog";
import Icon from "components/Icon/Icon";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { RuleDeletionDialogProps } from "features/Toolbar/RuleDeletionDialog.d";
import styles from "features/Toolbar/TagManagerDialog.module.css";
import { useRef, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

/** Confirms removal from the tag-manager draft; a declined prompt never changes a rule or the user's confirmation preference.
 * @param props Captured rule identity and consumer-owned confirmation/cancellation actions.
 * @returns A shared alert dialog with Cancel as its initial focus and a per-user suppression choice.
 */
export default function RuleDeletionDialog({
  request,
  onCancel,
  onConfirm,
}: RuleDeletionDialogProps): React.ReactElement {
  const { t } = useTranslation();

  const [suppress, setSuppress] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const kind = request.kind === "layer" ? "architectural layer" : "content tag";
  return (
    <AlertDialog
      open
      title={t("ui.delete.value", { p0: kind })}
      description={t("ui.remove.value.and.its.matching.rules.from.this.dialog.s.draft", {
        p0: request.name,
      })}
      size="medium"
      initialFocus={cancelRef}
      onOpenChange={
        /** Treats Escape and the close control as declining deletion. Inputs: next visibility. Returns: void. */ (
          next,
        ) => {
          if (!next) onCancel();
        }
      }
      footer={
        <div className={styles.footer}>
          <Button ref={cancelRef} onClick={onCancel}>
            {t("ui.cancel")}
          </Button>
          <Button
            variant="danger"
            startIcon={<Icon name="trash" size={16} />}
            onClick={
              /** Confirms only the currently displayed request and checkbox choice. Returns: void. */ () =>
                onConfirm(suppress)
            }
          >
            {t("ui.delete.rule")}
          </Button>
        </div>
      }
    >
      <div className={styles.confirmationBody}>
        <StatusMessage tone="warning">
          {t("ui.worktree.changes.are.applied.when.you.choose.update.nodes.from.rules")}
        </StatusMessage>
        <Checkbox
          label={t("ui.don.t.show.this.confirmation.again.for.this.user")}
          checked={suppress}
          onChange={
            /** Captures the local choice without applying it before confirmation. Inputs: checkbox event. Returns: void. */ (
              event,
            ) => setSuppress(event.currentTarget.checked)
          }
        />
        <p>
          {t("ui.save.user.settings.to.keep.this.preference.after.reload.you.can.re.enable.it.the")}
        </p>
      </div>
    </AlertDialog>
  );
}
