import { Section } from "playground/components/PlaygroundSurface";
import TaskFixtures from "playground/components/TaskFixtures";
import "playground/playground.css";
import { type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the tasks component contracts independently of the application.
 * @returns Interactive, localized tasks examples with their existing accessible labels.
 */
export default function TasksSection(): ReactElement {
  const { t } = useTranslation();

  return (
    <Section
      id="tasks"
      title={t("ui.background.processing")}
      description={t(
        "ui.unknown.totals.measured.counts.recoverable.failures.and.a.real.worker.task",
      )}
    >
      <TaskFixtures />
    </Section>
  );
}
