import { Section } from "playground/components/PlaygroundSurface";
import VisualFixtures from "playground/components/VisualFixtures";
import "playground/playground.css";
import { type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the visual component contracts independently of the application.
 * @returns Interactive, localized visual examples with their existing accessible labels.
 */
export default function VisualSection(): ReactElement {
  const { t } = useTranslation();

  return (
    <Section
      id="visual"
      title={t("ui.visual.contracts")}
      description={t("ui.svg.presets.shared.variants.custom.color.contrast.and.image.recovery")}
    >
      <VisualFixtures />
    </Section>
  );
}
