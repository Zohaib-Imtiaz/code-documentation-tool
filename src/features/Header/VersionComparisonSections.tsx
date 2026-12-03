import Badge from "components/Badge/Badge";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Icon from "components/Icon/Icon";
import styles from "features/Header/Header.module.css";
import type { VersionComparisonSectionsProps } from "features/Header/VersionComparisonSections.d";
import { useTranslation } from "shared/localization/use-translation";

/** Composes shared disclosures for version change categories; counts and semantic colors remain visible while rows collapse.
 * @param props Compared version changes; an empty category starts collapsed and nonempty categories start expanded.
 * @returns Independently keyboard-operable change sections in the available scrolling area.
 */
export default function VersionComparisonSections({
  comparison,
}: VersionComparisonSectionsProps): React.ReactElement {
  const { t } = useTranslation();

  const groups = [
    {
      title: t("ui.added"),
      icon: "plus" as const,
      color: "var(--dv-comparison-added)",
      tone: styles.toneAdded,
      items: comparison.added,
    },
    {
      title: t("ui.removed"),
      icon: "trash" as const,
      color: "var(--dv-comparison-removed)",
      tone: styles.toneRemoved,
      items: comparison.removed,
    },
    {
      title: t("ui.moved.renamed"),
      icon: "refresh" as const,
      color: "var(--dv-comparison-moved)",
      tone: styles.toneMoved,
      items: comparison.moved.map(
        /** Runs the comparison.moved.map; produces `${item.from} → ${item.to}`. Inputs: item. Returns: string. */ (
          item,
        ) => `${item.from} → ${item.to}`,
      ),
    },
    {
      title: t("ui.documentation.changes"),
      icon: "file-text" as const,
      color: "var(--dv-comparison-documentation)",
      tone: styles.toneDocumentation,
      items: comparison.documentation,
    },
    {
      title: t("ui.architectural.layer.changes"),
      icon: "list" as const,
      color: "var(--dv-comparison-layer)",
      tone: styles.toneLayer,
      items: comparison.layers.map(
        /** Runs the comparison.layers.map; produces `${item.path} · ${item.from} → ${item.to}`. Inputs: item. Returns: string. */ (
          item,
        ) => `${item.path} · ${item.from} → ${item.to}`,
      ),
    },
    {
      title: t("ui.content.tag.changes"),
      icon: "tags" as const,
      color: "var(--dv-comparison-tags)",
      tone: styles.toneTags,
      items: comparison.contentTags.map(
        /** Runs the comparison.contentTags.map; produces `${item.path} · ${item.from.join(", ") || "None"} → ${item.to.join(", ") || "None"}`. Inputs: item. Returns: string. */ (
          item,
        ) => `${item.path} · ${item.from.join(", ") || "None"} → ${item.to.join(", ") || "None"}`,
      ),
    },
    {
      title: t("ui.node.type.changes"),
      icon: "edit" as const,
      color: "var(--dv-comparison-type)",
      tone: styles.toneType,
      items: comparison.nodeTypes.map(
        /** Runs the comparison.nodeTypes.map; produces `${item.path} · ${item.from} → ${item.to}`. Inputs: item. Returns: string. */ (
          item,
        ) => `${item.path} · ${item.from} → ${item.to}`,
      ),
    },
  ];
  return (
    <div className={styles.changeList}>
      {groups.map(
        /** Renders one category through the shared disclosure API. Inputs: group. Returns: ExpandableCard with count/accent and domain rows. */ (
          group,
        ) => (
          <ExpandableCard
            key={group.title}
            tone="panel"
            density="compact"
            textTone="neutral"
            accentColor={group.color}
            defaultExpanded={group.items.length > 0}
            title={
              <span className={styles.changeGroupTitle}>
                <span className={group.tone}>{group.title}</span>
                <Badge tone="muted" size="compact">
                  {group.items.length}
                </Badge>
              </span>
            }
          >
            <div className={styles.changeGroupBody}>
              {group.items.length ? (
                group.items.map(
                  /** Renders one path with a category icon; preserves complete text for wrapping and accessibility. Inputs: line and index. Returns: a noninteractive change row. */ (
                    line,
                    index,
                  ) => (
                    <div className={styles.changeLine} key={`${line}-${index}`}>
                      <span className={group.tone}>
                        <Icon name={group.icon} size={12} />
                      </span>
                      <span>{line}</span>
                    </div>
                  ),
                )
              ) : (
                <span className={styles.noChanges}>{t("ui.none")}</span>
              )}
            </div>
          </ExpandableCard>
        ),
      )}
    </div>
  );
}
