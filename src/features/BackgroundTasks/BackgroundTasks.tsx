import TaskProgress from "components/TaskProgress/TaskProgress";
import styles from "features/BackgroundTasks/BackgroundTasks.module.css";
import { workspaceWorkerPool } from "runtime/background-task-runtime";
import { useTranslation } from "shared/localization/use-translation";
import { backgroundTaskStore } from "state/background-task-store";
import { useApplicationTasks } from "state/react-store";

/** Renders BackgroundTasks using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement | null produced by the described calculation or render.
 * @remarks Branches on !tasks.length.
 */
export default function BackgroundTasks(): React.ReactElement | null {
  const { t } = useTranslation();

  const tasks = useApplicationTasks();
  if (!tasks.length) return null;
  const active = tasks.filter(
    /** Runs the tasks.filter; produces task.status === "running" || task.status === "queued". Inputs: task. Returns: boolean. */ (
      task,
    ) => task.status === "running" || task.status === "queued",
  );
  const visible = [
    ...active.slice(0, 2),
    ...tasks
      .filter(
        /** Runs the tasks.filter; produces task.status !== "running" && task.status !== "queued". Inputs: task. Returns: boolean. */ (
          task,
        ) => task.status !== "running" && task.status !== "queued",
      )
      .slice(-1),
  ];
  return (
    <aside className={styles.root} aria-label={t("ui.background.processing")}>
      {active.length > 2 ? (
        <p>
          {active.length - 2} {t("ui.additional.tasks.waiting")}
        </p>
      ) : null}
      {visible.map(
        /** Runs the visible.map; produces <TaskProgress key={task.id} task={task} size="compact" onCancel={() => workspaceWorkerPool.cancel(task.id)} onDismiss={() => backgroundTaskStore.dismiss(task.i…. Inputs: task. Returns: Element. */ (
          task,
        ) => (
          <TaskProgress
            key={task.id}
            task={task}
            size="compact"
            onCancel={
              /** Runs the onCancel event/render callback; produces workspaceWorkerPool.cancel(task.id). No arguments. Returns: void; effect only. */ () =>
                workspaceWorkerPool.cancel(task.id)
            }
            onDismiss={
              /** Runs the onDismiss event/render callback; produces backgroundTaskStore.dismiss(task.id). No arguments. Returns: void; effect only. */ () =>
                backgroundTaskStore.dismiss(task.id)
            }
          />
        ),
      )}
    </aside>
  );
}
