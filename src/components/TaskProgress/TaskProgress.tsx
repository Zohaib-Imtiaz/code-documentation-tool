import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Progress from "components/Progress/Progress";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { TaskProgressProps } from "components/TaskProgress/TaskProgress.d";
import styles from "components/TaskProgress/TaskProgress.module.css";
import { useTranslation } from "shared/localization/use-translation";

/** Renders TaskProgress using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed TaskProgressProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function TaskProgress({
  animation = "default",
  task,
  size = "default",
  onCancel,
  onDismiss,
}: TaskProgressProps): React.ReactElement {
  const { t } = useTranslation();

  const active = task.status === "running" || task.status === "queued";
  const tone =
    task.status === "error"
      ? "error"
      : task.status === "completed"
        ? "success"
        : task.status === "cancelled" || task.backend === "fallback"
          ? "warning"
          : "info";
  const count = task.progress.completed;
  const total = task.progress.total;
  const determined = total !== undefined && total > 0 && count !== undefined;
  return (
    <Card
      animation={animation}
      as="section"
      tone="subtle"
      padding={size === "compact" ? "compact" : "default"}
      aria-label={task.title}
      data-task-status={task.status}
      data-task-backend={task.backend}
    >
      <div data-dv-animation={animation} className={styles.heading}>
        <strong>{task.title}</strong>
        {active && onCancel ? (
          <Button size="compact" variant="secondary" onClick={onCancel}>
            {t("ui.cancel")} {task.title}
          </Button>
        ) : !active && onDismiss ? (
          <Button size="compact" variant="text" onClick={onDismiss}>
            {t("ui.dismiss")} {task.title}
          </Button>
        ) : null}
      </div>
      <StatusMessage tone={tone} live="polite">
        {task.status === "cancelled"
          ? t("ui.cancelled")
          : task.status === "error"
            ? t("ui.failed")
            : task.progress.phase}
      </StatusMessage>
      {active ? (
        <Progress
          animation={animation}
          label={t("ui.value.progress", { p0: task.title })}
          indeterminate={!determined}
          value={count}
          max={total}
        />
      ) : null}
      <div data-dv-animation={animation} className={styles.meta}>
        <span>
          {count !== undefined
            ? total !== undefined
              ? t("ui.value.value.nodes", {
                  p0: count.toLocaleString(),
                  p1: total.toLocaleString(),
                })
              : t("ui.value.nodes.processed", { p0: count.toLocaleString() })
            : t("ui.total.not.yet.known")}
        </span>
        <span>
          {task.backend === "worker" ? t("ui.background.worker") : t("ui.main.thread.fallback")}
          {task.elapsedMs !== undefined ? t("ui.value.ms", { p0: Math.round(task.elapsedMs) }) : ""}
        </span>
      </div>
      {task.message ? (
        <p data-dv-animation={animation} className={styles.message}>
          {task.message}
        </p>
      ) : null}
    </Card>
  );
}
export type { TaskProgressProps } from "components/TaskProgress/TaskProgress.d";
