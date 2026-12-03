import Avatar from "components/Avatar/Avatar";
import Breadcrumb from "components/Breadcrumb/Breadcrumb";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Preview from "components/Preview/Preview";
import Progress from "components/Progress/Progress";
import ResizablePane from "components/ResizablePane/ResizablePane";
import type { PlaygroundSectionProps } from "playground/components/ComponentPlaygroundPage.d";
import MotionFixtures from "playground/components/MotionFixtures";
import { DemoCard, Section } from "playground/components/PlaygroundSurface";
import "playground/playground.css";
import { useState, type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the composites component contracts independently of the application.
 * @param props Shared event recorder and bounded example history.
 * @returns Interactive, localized composites examples with their existing accessible labels.
 */
export default function CompositesSection({
  appendLog,
}: Pick<PlaygroundSectionProps, "appendLog">): ReactElement {
  const { t } = useTranslation();

  const [progress, setProgress] = useState(62);
  return (
    <Section
      id="composites"
      title={t("ui.disclosure.and.surfaces")}
      description={t("ui.cards.avatar.preview.progress.breadcrumb.and.status.presentation")}
    >
      <div className="component-card-grid">
        <DemoCard
          id="motion"
          title={t("ui.animation.choices")}
          description={t("ui.press.reveal.fade.and.opt.out")}
        >
          <MotionFixtures />
        </DemoCard>
        <DemoCard
          id="disclosure"
          title={t("ui.disclosure.card")}
          description={t("ui.expandable.details.and.actions")}
        >
          <ExpandableCard
            title={t("ui.expandable.rule.card")}
            summary={t("ui.3.rules")}
            actions={
              <Button
                variant="text"
                size="compact"
                onClick={
                  /** Runs the onClick event/render callback; produces appendLog("Rule action"). No arguments. Returns: void; effect only. */ () =>
                    appendLog("Rule action")
                }
              >
                {t("ui.edit")}
              </Button>
            }
          >
            <p>
              {t(
                "ui.this.details.region.is.controlled.by.a.disclosure.button.actions.remain.separate",
              )}
            </p>
          </ExpandableCard>
        </DemoCard>
        <DemoCard
          id="profile-card"
          title={t("ui.card.and.avatar")}
          description={t("ui.raised.surface")}
        >
          <Card tone="raised" padding="default">
            <div className="inline-control">
              <Avatar name="Directory Visualizer" size="large" />
              <div>
                <strong>{t("ui.directory.visualizer")}</strong>
                <div className="muted">{t("ui.presentational.avatar.and.card.surface")}</div>
              </div>
            </div>
          </Card>
        </DemoCard>
        <DemoCard
          id="previews"
          title={t("ui.preview.states")}
          description={t("ui.ready.loading.and.error")}
        >
          <div className="stack">
            <Preview state="ready" title={t("ui.ready.preview")}>
              {t("ui.a.ready.preview.slot")}
            </Preview>
            <Preview state="loading" />
            <Preview state="error" error="Fixture preview failed." />
          </div>
        </DemoCard>
        <DemoCard
          id="progress"
          title={t("ui.progress.and.breadcrumb")}
          description={t("ui.progress.updates.and.navigation")}
        >
          <div className="stack">
            <div className="toolbar">
              <Progress label={t("ui.sync.progress")} value={progress} />
              <Button
                variant="secondary"
                size="compact"
                onClick={
                  /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                    setProgress(
                      /** Computes the next Progress state from value >= 100 ? 0 : value + 10; preserves unchanged fields through the returned value. Inputs: value. Returns: number. */ (
                        value,
                      ) => (value >= 100 ? 0 : value + 10),
                    )
                }
              >
                {t("ui.advance")}
              </Button>
            </div>
            <Breadcrumb
              items={[
                {
                  id: "root",
                  label: t("ui.workspace.21a323"),
                  /** Implements onSelect within playground/components/ComponentPlaygroundPage; produces appendLog("Root breadcrumb"). No arguments. Returns: void; effect only. */ onSelect:
                    () => appendLog("Root breadcrumb"),
                },
                {
                  id: "src",
                  label: t("ui.src"),
                  /** Implements onSelect within playground/components/ComponentPlaygroundPage; produces appendLog("src breadcrumb"). No arguments. Returns: void; effect only. */ onSelect:
                    () => appendLog("src breadcrumb"),
                },
                { id: "components", label: t("ui.components"), current: true },
              ]}
            />
          </div>
        </DemoCard>
        <DemoCard
          id="resizable-pane"
          title={t("ui.resizable.pane")}
          description={t("ui.pointer.and.keyboard.resizing.with.fixed.minimum.and.maximum.widths")}
          className="span-4"
        >
          <div className="resizable-demo">
            <ResizablePane
              id="resizable-demo-explorer"
              className="resizable-demo-pane"
              defaultSize={220}
              minSize={160}
              maxSize={360}
              handleLabel={t("ui.resize.playground.explorer")}
              role="region"
              aria-label={t("ui.playground.explorer")}
            >
              <strong>{t("ui.explorer")}</strong>
              <span>{t("ui.src")}</span>
              <span>{t("ui.components")}</span>
              <span>{t("ui.tests")}</span>
            </ResizablePane>
            <div className="resizable-demo-detail">
              <strong>{t("ui.details")}</strong>
              <span>
                {t(
                  "ui.the.explorer.keeps.its.chosen.pixel.width.while.this.area.consumes.the.remaining",
                )}
              </span>
            </div>
          </div>
        </DemoCard>
      </div>
    </Section>
  );
}
