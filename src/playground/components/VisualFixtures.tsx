import Avatar from "components/Avatar/Avatar";
import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import ColorInput from "components/ColorInput/ColorInput";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Field from "components/Field/Field";
import Icon from "components/Icon/Icon";
import WorkspaceIcon from "components/Icon/WorkspaceIcon";
import { useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

const avatarImage =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="40" height="40"%3E%3Crect width="40" height="40" fill="%235e81ac"/%3E%3C/svg%3E';

/** Renders VisualFixtures using its typed props and shared theme/component contracts; exposes status semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function VisualFixtures(): React.ReactElement {
  const { t } = useTranslation();

  const [avatarSource, setAvatarSource] = useState("/missing-avatar-fixture.png");
  const [expanded, setExpanded] = useState(false);
  const [actions, setActions] = useState(0);
  return (
    <div className="component-card-grid">
      <article className="component-card" aria-label={t("ui.svg.icon.fixtures")}>
        <div className="component-card-heading">
          <h3>{t("ui.bundled.svg.icons")}</h3>
        </div>
        <div className="component-card-body stack">
          <div className="inline-control">
            <Icon name="settings" decorative={false} label={t("ui.settings.illustration")} />
            <Icon name="refresh" />
            <span>{t("ui.decorative.icons.do.not.enter.accessible.names")}</span>
          </div>
          {(["lucide", "outline", "compact", "material"] as const).map(
            /** Runs the (["lucide", "outline", "compact", "material"] as const).map; produces <div className="inline-control" data-icon-preset={theme} key={theme}><WorkspaceIcon theme={theme} node={{ name: "src", type: "folder" }} /><WorkspaceIcon theme…. Inputs: theme. Returns: Element. */ (
              theme,
            ) => (
              <div className="inline-control" data-icon-preset={theme} key={theme}>
                <WorkspaceIcon theme={theme} node={{ name: "src", type: "folder" }} />
                <WorkspaceIcon theme={theme} node={{ name: "main.ts", type: "file" }} />
                <span>{theme}</span>
              </div>
            ),
          )}
        </div>
      </article>
      <article className="component-card" aria-label={t("ui.disclosure.variants")}>
        <div className="component-card-heading">
          <h3>{t("ui.disclosure.variants")}</h3>
        </div>
        <div className="component-card-body stack">
          <ExpandableCard
            title={t("ui.stacked.selected.disclosure")}
            layout="stacked"
            state="selected"
            bodyTone="subtle"
            expanded={expanded}
            onExpandedChange={setExpanded}
            actions={
              <Button
                size="compact"
                variant="secondary"
                onClick={
                  /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                    setActions(
                      /** Computes the next Actions state from value + 1; preserves unchanged fields through the returned value. Inputs: value. Returns: number. */ (
                        value,
                      ) => value + 1,
                    )
                }
              >
                {t("ui.sibling.action")}
              </Button>
            }
          >
            <p>{t("ui.shared.version.card.details")}</p>
          </ExpandableCard>
          <ExpandableCard title={t("ui.disabled.disclosure")} disabled>
            <p>{t("ui.unavailable.details")}</p>
          </ExpandableCard>
          <span role="status" aria-label={t("ui.sibling.action.count")}>
            {actions}
          </span>
          <ExpandableCard title={t("ui.compact.rule.disclosure")} density="compact" defaultExpanded>
            <Field label={t("ui.compact.rule.field")} variant="caption">
              {
                /** Runs the local callback; produces <ColorInput {...controlProps} block defaultValue="#5e81ac" />. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => <ColorInput {...controlProps} block defaultValue="#5e81ac" />
              }
            </Field>
          </ExpandableCard>
        </div>
      </article>
      <article className="component-card" aria-label={t("ui.shared.field.variants")}>
        <div className="component-card-heading">
          <h3>{t("ui.field.and.surface.variants")}</h3>
        </div>
        <div className="component-card-body stack">
          <Card tone="subtle" padding="compact" focusHighlight>
            <Field variant="caption" label={t("ui.caption.color")}>
              {
                /** Runs the local callback; produces <ColorInput {...controlProps} block defaultValue="#5e81ac" />. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => <ColorInput {...controlProps} block defaultValue="#5e81ac" />
              }
            </Field>
          </Card>
          <Card
            as="button"
            type="button"
            interactive
            padding="compact"
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setActions(
                  /** Computes the next Actions state from value + 1; preserves unchanged fields through the returned value. Inputs: value. Returns: number. */ (
                    value,
                  ) => value + 1,
                )
            }
          >
            {t("ui.interactive.card.action")}
          </Card>
          <div className="badge-stack">
            <Badge color="#f8fafc">{t("ui.pale.custom.badge")}</Badge>
            <Badge color="#020617">{t("ui.dark.custom.badge")}</Badge>
            <Badge color="#5e81ac">{t("ui.nordic.custom.badge")}</Badge>
          </div>
        </div>
      </article>
      <article className="component-card" aria-label={t("ui.avatar.recovery")}>
        <div className="component-card-heading">
          <h3>{t("ui.avatar.recovery")}</h3>
        </div>
        <div className="component-card-body stack">
          <Avatar name="Recovery fixture" size="large" src={avatarSource} />
          <Button
            variant="secondary"
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setAvatarSource(avatarImage)
            }
          >
            {t("ui.use.valid.avatar.image")}
          </Button>
          <span>{t("ui.changing.the.source.retries.an.image.after.an.earlier.failure")}</span>
        </div>
      </article>
    </div>
  );
}
