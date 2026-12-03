import Button from "components/Button/Button";
import Icon from "components/Icon/Icon";
import Snackbar from "components/Snackbar/Snackbar";
import IconCopyProgress from "features/IconCopyTask/IconCopyProgress";
import styles from "features/IconCopyTask/IconCopySnackbar.module.css";
import { iconCopyTask } from "runtime/icon-copy-task";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationIconCopy } from "state/react-store";

/** Presents minimized copying without taking focus, preserving actual progress and explicit restore/cancel/retry controls.
 * @returns Stable bottom progress while minimized; copied-pack readiness is presented by a separate activation prompt.
 */
export default function IconCopySnackbar(): React.ReactElement {
  const { t } = useTranslation();

  const task = useApplicationIconCopy();
  const running = task?.status === "running";
  const announcement = task
    ? `${task.label}: ${task.message || (task.cancelRequested ? "Cancelling icon copying." : `${task.progress.phase} icon pack.`)}`
    : "";
  return (
    <Snackbar
      open={Boolean(task?.minimized && ["running", "error", "cancelled"].includes(task.status))}
      width="wide"
      tone={task?.status === "error" ? "error" : running ? "info" : "warning"}
      placement="bottom-center"
      duration={0}
      dismissible={!running}
      closeLabel={t("ui.dismiss.icon.copy.task")}
      announcement={announcement}
      onOpenChange={
        /** Dismisses terminal feedback only; a running operation cannot be closed accidentally. Inputs: open. Returns: void. */ (
          open,
        ) => {
          if (!open) iconCopyTask.dismiss();
        }
      }
      action={{
        label: t("ui.restore.dialog"),
        /** Restores the same task, never starting a second copy. Returns: void. */ onClick: () =>
          iconCopyTask.restore(),
      }}
    >
      {task ? (
        <div className={styles.content}>
          <strong>{task.label}</strong>
          {running ? <IconCopyProgress progress={task.progress} /> : <p>{task.message}</p>}
          <div className={styles.actions}>
            {running ? (
              <Button
                size="compact"
                disabled={task.cancelRequested || task.progress.phase === "activating"}
                onClick={
                  /** Requests cancellation while keeping feedback visible until cleanup finishes. Returns: void. */ () =>
                    iconCopyTask.cancel()
                }
              >
                {task.cancelRequested ? t("ui.cancelling") : t("ui.cancel.copy")}
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="compact"
                startIcon={<Icon name="refresh" size={14} />}
                onClick={
                  /** Retries captured input within the original workspace. Returns: void. */ () => {
                    void iconCopyTask.retry();
                  }
                }
              >
                {t("ui.retry.copy")}
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </Snackbar>
  );
}
