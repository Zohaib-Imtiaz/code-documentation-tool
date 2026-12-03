import Badge from "components/Badge/Badge";
import Icon from "components/Icon/Icon";
import Tree from "components/Tree/Tree";
import type { PlaygroundSectionProps } from "playground/components/ComponentPlaygroundPage.d";
import { DemoCard, Section } from "playground/components/PlaygroundSurface";
import { treeItems, treeLayers } from "playground/components/playground-examples";
import "playground/playground.css";
import { type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the data component contracts independently of the application.
 * @param props Shared event recorder and bounded example history.
 * @returns Interactive, localized data examples with their existing accessible labels.
 */
export default function DataSection({
  appendLog,
}: Pick<PlaygroundSectionProps, "appendLog">): ReactElement {
  const { t } = useTranslation();

  return (
    <Section
      id="data"
      title={t("ui.tree")}
      description={t("ui.one.composite.tab.stop.logical.focus.selection.expansion.and.typeahead")}
    >
      <DemoCard
        id="tree"
        title={t("ui.architectural.tree")}
        description={t("ui.layer.metadata.stays.right.aligned.and.selection.remains.independent")}
      >
        <div className="tree-demo">
          <Tree
            items={treeItems}
            label={t("ui.component.fixture.tree")}
            defaultExpandedIds={new Set(["src", "components"])}
            onSelectedIdChange={
              /** Runs the onSelectedIdChange event/render callback; produces appendLog(`Tree selected: ${id}`). Inputs: id. Returns: void; effect only. */ (
                id,
              ) => appendLog(`Tree selected: ${id}`)
            }
            renderIcon={
              /** Handles renderIcon for the owning control through the supplied state/callback contract. Inputs: props. Returns: Element. */ ({
                item,
              }) => <Icon name={item.children?.length ? "folder" : "file"} />
            }
            renderMeta={
              /** Handles renderMeta for the owning control through the supplied state/callback contract. Inputs: props. Returns: Element. */ ({
                item,
              }) => (
                <Badge tone="muted" size="compact">
                  {treeLayers[item.id] ?? t("ui.unassigned")}
                </Badge>
              )
            }
          />
          <p className="muted">
            {t("ui.focus.the.tree.then.use.arrows.home.end.enter.space.and.typeahead")}
          </p>
        </div>
      </DemoCard>
    </Section>
  );
}
