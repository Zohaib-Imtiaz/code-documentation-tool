import ActivityLog from "components/ActivityLog/ActivityLog";
import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import EmptyState from "components/EmptyState/EmptyState";
import Icon from "components/Icon/Icon";
import Statistic from "components/Statistic/Statistic";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { PlaygroundSectionProps } from "playground/components/ComponentPlaygroundPage.d";
import { DemoCard, Section } from "playground/components/PlaygroundSurface";
import "playground/playground.css";
import { useState, type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the foundations component contracts independently of the application.
 * @param props Shared event recorder and bounded example history.
 * @returns Interactive, localized foundations examples with their existing accessible labels.
 */
export default function FoundationsSection({
  appendLog,
  log,
}: PlaygroundSectionProps): ReactElement {
  const { t } = useTranslation();

  const [loading, setLoading] = useState(false);
  return (
    <Section
      id="foundations"
      title={t("ui.foundations")}
      description={t("ui.button.variants.semantic.badges.feedback.and.empty.states")}
    >
      <div className="component-card-grid">
        <DemoCard id="buttons" title={t("ui.buttons")} description={t("ui.variants.and.states")}>
          <div className="demo-grid button-grid">
            {(
              ["primary", "secondary", "default", "text", "danger", "warning", "success"] as const
            ).map(
              /** Runs the (["primary", "secondary", "default", "text", "danger", "warning", "success"] as const).map; produces <div className="demo-tile" key={variant}><span className="tile-label">{variant}</span><Button variant={variant} onClick={() => appendLog(`${variant} clicked`)}…. Inputs: variant. Returns: Element. */ (
                variant,
              ) => (
                <div className="demo-tile" key={variant}>
                  <span className="tile-label">{variant}</span>
                  <Button
                    variant={variant}
                    onClick={
                      /** Runs the onClick event/render callback; produces appendLog(`${variant} clicked`). No arguments. Returns: void; effect only. */ () =>
                        appendLog(`${variant} clicked`)
                    }
                  >
                    {variant[0].toUpperCase() + variant.slice(1)}
                  </Button>
                </div>
              ),
            )}
            <div className="demo-tile">
              <span className="tile-label">{t("ui.loading.b4a070")}</span>
              <Button
                variant="primary"
                loading={loading}
                onClick={
                  /** Runs the onClick event/render callback; delegates to window.setTimeout. No arguments. Returns: void; effect only. */ () => {
                    setLoading(true);
                    window.setTimeout(
                      /** Runs the window.setTimeout callback; produces setLoading(false). No arguments. Returns: void; effect only. */ () =>
                        setLoading(false),
                      700,
                    );
                  }
                }
              >
                {t("ui.save.changes.dd0ae7")}
              </Button>
            </div>
            <div className="demo-tile">
              <span className="tile-label">{t("ui.disabled")}</span>
              <Button variant="primary" disabled>
                {t("ui.disabled.action")}
              </Button>
            </div>
            <div className="demo-tile">
              <span className="tile-label">{t("ui.icon.only")}</span>
              <Button
                startIcon={<Icon name="refresh" />}
                variant="text"
                iconOnly
                aria-label={t("ui.refresh.data")}
                onClick={
                  /** Runs the onClick event/render callback; produces appendLog("Refresh clicked"). No arguments. Returns: void; effect only. */ () =>
                    appendLog("Refresh clicked")
                }
              ></Button>
            </div>
            <div className="demo-tile">
              <span className="tile-label">{t("ui.icon.slots")}</span>
              <Button
                variant="secondary"
                startIcon={<Icon name="compass" />}
                endIcon={<Icon name="chevron-right" />}
              >
                {t("ui.navigate")}
              </Button>
            </div>
          </div>
        </DemoCard>
        <DemoCard
          id="semantic-badges"
          title={t("ui.semantic.badges")}
          description={t("ui.compact.status.labels")}
        >
          <div className="badge-stack">
            <Badge tone="primary">{t("ui.12.items")}</Badge>
            <Badge tone="success">{t("ui.synced")}</Badge>
            <Badge tone="warning">{t("ui.needs.review")}</Badge>
            <Badge tone="danger">{t("ui.error")}</Badge>
          </div>
        </DemoCard>
        <DemoCard
          id="status-messages"
          title={t("ui.status.messages")}
          description={t("ui.informational.and.live.feedback")}
        >
          <div className="status-stack">
            <StatusMessage tone="info" title={t("ui.informational.status")}>
              {t("ui.the.component.contract.is.visible.in.this.fixture")}
            </StatusMessage>
            <StatusMessage tone="error" title={t("ui.error.status")} live="assertive">
              {t("ui.a.feature.may.provide.an.actionable.error")}
            </StatusMessage>
          </div>
        </DemoCard>
        <DemoCard
          id="empty-state"
          title={t("ui.empty.state")}
          description={t("ui.actionable.no.data.surface")}
        >
          <EmptyState
            title={t("ui.no.workspace.selected")}
            description={t("ui.use.the.action.below.to.start.a.deterministic.feature.fixture")}
            icon={<Icon name="folder" />}
            actions={
              <Button
                variant="primary"
                onClick={
                  /** Runs the onClick event/render callback; produces appendLog("Empty state action"). No arguments. Returns: void; effect only. */ () =>
                    appendLog("Empty state action")
                }
              >
                {t("ui.choose.workspace")}
              </Button>
            }
          />
        </DemoCard>
        <DemoCard
          id="statistics"
          title={t("ui.statistics")}
          description={t("ui.semantic.and.custom.accent.variants")}
        >
          <div className="demo-grid">
            <Statistic value="94%" label={t("ui.coverage")} tone="success" />
            <Statistic value={7} label={t("ui.warnings")} tone="warning" />
            <Statistic value={3} label={t("ui.changes")} color="#8b5cf6" />
          </div>
        </DemoCard>
        <DemoCard
          id="event-log"
          title={t("ui.event.log")}
          description={t("ui.deterministic.user.action.stream")}
          className="span-4"
        >
          <ActivityLog
            entries={log.map(
              /** Runs the log.map; produces ({ timestamp: item.timestamp, userId: item.user, text: item.message }). Inputs: item. Returns: { timestamp: string; userId: string; text: string; }. */ (
                item,
              ) => ({ timestamp: item.timestamp, userId: item.user, text: item.message }),
            )}
            label={t("ui.component.playground.activity.log")}
            emptyMessage={t("ui.no.events.yet")}
          />
        </DemoCard>
      </div>
    </Section>
  );
}
