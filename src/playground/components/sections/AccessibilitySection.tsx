import AccessibilityFixtures from "playground/components/AccessibilityFixtures";
import { Section } from "playground/components/PlaygroundSurface";
import "playground/playground.css";
import { type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the accessibility component contracts independently of the application.
 * @returns Interactive, localized accessibility examples with their existing accessible labels.
 */
export default function AccessibilitySection(): ReactElement {
  const { t } = useTranslation();

  return (
    <Section
      id="accessibility"
      title={t("ui.accessibility.regression.fixtures")}
      description={t(
        "ui.nested.dismissal.native.dialog.focus.disabled.and.removed.tree.rows.and.inline.p",
      )}
    >
      <AccessibilityFixtures />
    </Section>
  );
}
