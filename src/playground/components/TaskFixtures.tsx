import Button from "components/Button/Button";
import TaskProgress from "components/TaskProgress/TaskProgress";
import { useEffect, useRef } from "react";
import { workspaceWorkerPool } from "runtime/background-task-runtime";
import { useTranslation } from "shared/localization/use-translation";
import { backgroundTaskStore } from "state/background-task-store";
import { useApplicationTasks } from "state/react-store";

/** Renders TaskFixtures using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function TaskFixtures(): React.ReactElement {
  const { t } = useTranslation();

  const tasks = useApplicationTasks();
  const controller = useRef<AbortController | null>(null);
  const task = tasks.findLast(
    /** Runs the tasks.findLast callback; produces candidate.title === "Playground processing". Inputs: candidate. Returns: boolean. */ (
      candidate,
    ) => candidate.title === "Playground processing",
  );
  useEffect(
    /** Runs the lifecycle effect; produces () => controller.current?.abort(). No arguments. Returns: () => void | undefined. */ () =>
      /** Runs the local callback; produces controller.current?.abort(). No arguments. Returns: void | undefined. */ () =>
        controller.current?.abort(),
    [],
  );

  /** Implements start within playground/components/TaskFixtures; delegates to controller.current?.abort, Array.from, workspaceWorkerPool.run("documentation", { root, configuration: {} }, { title: "Playground processing", revision: "playground", isCurrent: () => !abort.signal.aborted, signal: abort.signal }).catch, workspaceWorkerPool.run.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Assignments: controller.current.
   */
  const start = (): void => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const root = {
      name: "fixture",
      path: "fixture",
      type: "folder" as const,
      children: Array.from(
        { length: 50_000 },
        /** Runs the Array.from callback; produces ({ name: `file-${index}.ts`, path: `fixture/file-${index}.ts`, type: "file" as const }). Inputs: _, index. Returns: { name: string; path: string; type: "file"; }. */ (
          _,
          index,
        ) => ({
          name: `file-${index}.ts`,
          path: `fixture/file-${index}.ts`,
          type: "file" as const,
        }),
      ),
    };
    void workspaceWorkerPool
      .run(
        "documentation",
        { root, configuration: {} },
        {
          title: t("ui.playground.processing"),
          revision: "playground",
          /** Implements isCurrent within playground/components/TaskFixtures; produces !abort.signal.aborted. No arguments. Returns: boolean. */ isCurrent:
            () => !abort.signal.aborted,
          signal: abort.signal,
        },
      )
      .catch(
        /** Runs the promise catch continuation; produces undefined. No arguments. Returns: undefined. */ () =>
          undefined,
      );
  };
  const sample = {
    id: "example",
    revision: "example",
    title: t("ui.progress.example"),
    status: "running" as const,
    backend: "worker" as const,
    startedAt: 0,
  };
  return (
    <div className="component-card-grid">
      <article className="component-card">
        <div className="component-card-heading">
          <h3>{t("ui.unknown.total")}</h3>
        </div>
        <div className="component-card-body">
          <TaskProgress
            task={{ ...sample, progress: { phase: "Validating JSON" } }}
            size="compact"
          />
        </div>
      </article>
      <article className="component-card">
        <div className="component-card-heading">
          <h3>{t("ui.counted.phase")}</h3>
        </div>
        <div className="component-card-body">
          <TaskProgress
            task={{
              ...sample,
              title: t("ui.counted.example"),
              progress: { phase: "Matching nodes", completed: 2000, total: 5000 },
            }}
          />
        </div>
      </article>
      <article className="component-card">
        <div className="component-card-heading">
          <h3>{t("ui.recoverable.failure")}</h3>
        </div>
        <div className="component-card-body">
          <TaskProgress
            task={{
              ...sample,
              status: "error",
              progress: { phase: "Validation" },
              message: "Invalid file. Existing workspace retained.",
            }}
          />
        </div>
      </article>
      <article className="component-card">
        <div className="component-card-heading">
          <h3>{t("ui.real.worker.task")}</h3>
        </div>
        <div className="component-card-body stack">
          <Button variant="primary" onClick={start}>
            {t("ui.process.50.001.demo.nodes")}
          </Button>
          {task ? (
            <TaskProgress
              task={task}
              size="compact"
              onCancel={
                /** Runs the onCancel event/render callback; produces controller.current?.abort(). No arguments. Returns: void | undefined. */ () =>
                  controller.current?.abort()
              }
              onDismiss={
                /** Runs the onDismiss event/render callback; produces backgroundTaskStore.dismiss(task.id). No arguments. Returns: void; effect only. */ () =>
                  backgroundTaskStore.dismiss(task.id)
              }
            />
          ) : (
            <p>
              {t("ui.starts.an.isolated.documentation.task.the.application.tree.stays.unchanged")}
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
