import Button from "components/Button/Button";
import { AlertDialog } from "components/Dialog/Dialog";
import Icon from "components/Icon/Icon";
import StatusMessage from "components/StatusMessage/StatusMessage";
import styles from "features/IconCopyTask/IconCopySnackbar.module.css";
import { useRef } from "react";
import { iconCopyTask } from "runtime/icon-copy-task";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationIconCopy } from "state/react-store";

/** Presents successful copying as an explicit activation choice, with safe Later/Escape and activation-only retry.
 * @returns The shared alert dialog for a ready/activating pack, or null while copying or idle.
 */
export default function IconCopyReadyDialog(): React.ReactElement | null {
  const { t } = useTranslation();

  const task = useApplicationIconCopy();
  const laterRef = useRef<HTMLButtonElement>(null);
  if (!task || !["ready", "activating", "activation-error"].includes(task.status)) return null;
  const activating = task.status === "activating";
  return (
    <AlertDialog
      open
      title={t("ui.icon.pack.copied")}
      description={t("ui.value.is.available.now.would.you.like.to.activate.it", { p0: task.label })}
      size="medium"
      initialFocus={laterRef}
      closeDisabled={activating}
      onOpenChange={
        /** Chooses Later when closing the readiness prompt; activation cannot be dismissed while committing. Inputs: open. Returns: void. */ (
          open,
        ) => {
          if (!open && !activating) iconCopyTask.dismiss();
        }
      }
      footer={
        <div className={styles.actions}>
          <Button
            ref={laterRef}
            disabled={activating}
            onClick={
              /** Leaves the copied pack available without changing the applied icon theme. Returns: void. */ () =>
                iconCopyTask.dismiss()
            }
          >
            {t("ui.later")}
          </Button>
          <Button
            variant="primary"
            startIcon={<Icon name="check" size={16} />}
            loading={activating}
            loadingLabel={t("ui.activating.pack")}
            onClick={
              /** Activates the copied pack only after the user's explicit choice; retry never copies again. Returns: void. */ () => {
                void iconCopyTask.activate();
              }
            }
          >
            {task.status === "activation-error" ? t("ui.retry.activation") : t("ui.activate.pack")}
          </Button>
        </div>
      }
    >
      <div className={styles.content}>
        <StatusMessage tone="success">
          {t("ui.copying.completed.successfully.you.can.activate.this.pack.now.or.choose.it.later")}
        </StatusMessage>
        {task.message ? (
          <StatusMessage tone="error" live="assertive">
            {task.message} {t("ui.the.copied.pack.is.retained.retry.activation.or.choose.later")}
          </StatusMessage>
        ) : null}
      </div>
    </AlertDialog>
  );
}
