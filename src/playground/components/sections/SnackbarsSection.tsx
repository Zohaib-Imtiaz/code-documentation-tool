import { DemoCard, Section } from "playground/components/PlaygroundSurface";
import SnackbarFixtures from "playground/components/SnackbarFixtures";
import "playground/playground.css";
import { type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the snackbars component contracts independently of the application.
 * @returns Interactive, localized snackbars examples with their existing accessible labels.
 */
export default function SnackbarsSection(): ReactElement {
  const { t } = useTranslation();

  return (
    <Section
      id="snackbars"
      title={t("ui.snackbar")}
      description={t(
        "ui.neutral.info.success.warning.and.error.notifications.with.actions.dismissal.and.",
      )}
    >
      <p>
        <a href="/playground/components?component=Snackbar#interactive">
          {t("ui.configure.snackbar.props.and.copy.its.react.example")}
        </a>
      </p>
      <div className="component-card-grid">
        <DemoCard
          id="snackbar-variants"
          title={t("ui.snackbar.variants")}
          description={t(
            "ui.all.five.tones.the.interactive.lab.includes.all.six.placements.size.action.durat",
          )}
        >
          <SnackbarFixtures />
        </DemoCard>
      </div>
    </Section>
  );
}
