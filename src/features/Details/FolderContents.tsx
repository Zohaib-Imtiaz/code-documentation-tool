import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Icon from "components/Icon/Icon";
import WorkspaceIcon from "components/Icon/WorkspaceIcon";
import styles from "features/Details/Details.module.css";
import type { FolderContentsProps } from "features/Details/FolderContents.d";
import { useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

const pageSize = 40;

/** Renders FolderContents using its typed props and shared theme/component contracts; exposes status semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed FolderContentsProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on page !== requestedPage.
 */
export default function FolderContents({
  items,
  iconTheme,
  customIconMap,
  layerOptions,
  onSelect,
}: FolderContentsProps): React.ReactElement {
  const { t } = useTranslation();

  const [requestedPage, setPage] = useState(0);
  const pages = Math.ceil(items.length / pageSize);
  const page = Math.min(requestedPage, Math.max(0, pages - 1));
  if (page !== requestedPage) setPage(page);
  const visibleItems = items.slice(page * pageSize, (page + 1) * pageSize);
  return (
    <>
      {pages > 1 ? (
        <nav className={styles.contentsPagination} aria-label={t("ui.folder.contents.pages")}>
          <span role="status">
            {page * pageSize + 1}–{Math.min(items.length, (page + 1) * pageSize)} {t("ui.of")}{" "}
            {items.length} {t("ui.items")}
          </span>
          <Button
            size="compact"
            startIcon={<Icon name="chevron-left" />}
            disabled={page === 0}
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setPage(page - 1)
            }
          >
            {t("ui.previous.contents")}
          </Button>
          <Button
            size="compact"
            endIcon={<Icon name="chevron-right" />}
            disabled={page === pages - 1}
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setPage(page + 1)
            }
          >
            {t("ui.next.contents")}
          </Button>
        </nav>
      ) : null}
      <div className={styles.directoryGrid}>
        {visibleItems.map(
          /** Runs the visibleItems.map; produces <Card as="button" type="button" tone="panel" padding="compact" interactive className={styles.directoryCard} data-folder-content-path={child.path} key={child.pa…. Inputs: child. Returns: Element. */ (
            child,
          ) => (
            <Card
              as="button"
              type="button"
              tone="panel"
              padding="compact"
              interactive
              className={styles.directoryCard}
              data-folder-content-path={child.path}
              key={child.path}
              onClick={
                /** Runs the onClick event/render callback; produces onSelect(child.path). No arguments. Returns: void; effect only. */ () =>
                  onSelect(child.path)
              }
            >
              <span className={styles.directoryTop}>
                <span className={styles.directoryTitle}>
                  <WorkspaceIcon node={child} theme={iconTheme} customMap={customIconMap} />
                  {child.name}
                </span>
                <Badge
                  tone={child.layer ? "primary" : "muted"}
                  size="compact"
                  color={
                    layerOptions.find(
                      /** Runs the layerOptions.find; produces option.value === child.layer. Inputs: option. Returns: boolean. */ (
                        option,
                      ) => option.value === child.layer,
                    )?.color
                  }
                >
                  {child.layer || t("ui.unassigned")}
                </Badge>
              </span>
              <span className={styles.directoryDescription}>
                {child.description || t("ui.no.description.available")}
              </span>
            </Card>
          ),
        )}
      </div>
    </>
  );
}
