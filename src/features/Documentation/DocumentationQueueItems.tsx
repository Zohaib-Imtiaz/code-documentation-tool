import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import Badge, { type BadgeTone } from "components/Badge/Badge";
import Card from "components/Card/Card";
import type { DocumentationWorkItem } from "core/Documentation/Documentation.d";
import styles from "features/Documentation/Documentation.module.css";
import type { DocumentationQueueItemsProps } from "features/Documentation/DocumentationQueueItems.d";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useTranslation } from "shared/localization/use-translation";

/** Implements issueTone within features/Documentation/DocumentationQueueItems; produces "warning" or "danger".
 * @param issue Typed issue input.
 * @returns BadgeTone produced by the described calculation or render.
 * @remarks Branches on issue.startsWith("Generated"); issue.startsWith("Missing").
 */
function issueTone(issue: string): BadgeTone {
  if (issue.startsWith("Generated")) return "warning";
  if (issue.startsWith("Missing")) return "danger";
  return issue === "Untagged" ? "primary" : "muted";
}

/** Renders QueueCard using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed { item: DocumentationWorkItem; active: boolean; busy?: boolean; onOpen: () => void; onFocus?: () => void; tabIndex?: number; } fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
function QueueCard({
  item,
  active,
  onOpen,
  onFocus,
  tabIndex,
  busy,
}: {
  item: DocumentationWorkItem;
  active: boolean;
  busy?: boolean;
  onOpen: () => void;
  onFocus?: () => void;
  tabIndex?: number;
}): React.ReactElement {
  const { t, source } = useTranslation();

  const resolved = item.score === 0;
  return (
    <Card
      as="button"
      type="button"
      tone="subtle"
      padding="compact"
      interactive
      state={resolved ? "success" : active ? "selected" : "default"}
      className={styles.queueItem}
      data-documentation-path={item.path}
      data-resolved={resolved ? "true" : "false"}
      aria-disabled={busy || undefined}
      aria-current={active ? "true" : undefined}
      tabIndex={tabIndex}
      onFocus={onFocus}
      onClick={onOpen}
    >
      <span className={styles.queueItemTop}>
        <span className={styles.queuePath}>{item.path}</span>
        <Badge size="compact" tone={resolved ? "success" : active ? "primary" : "muted"}>
          {resolved ? t("ui.resolved") : active ? t("ui.selected") : t("ui.open")}
        </Badge>
      </span>
      <span className={styles.queueMeta}>
        {item.type === "folder" ? t("ui.folder") : t("ui.file")} ·{" "}
        {resolved
          ? t("ui.resolved.in.this.session")
          : t("ui.value.issuevalue", { p0: item.score, p1: item.score === 1 ? "" : "s" })}
      </span>
      <span className={styles.issueList}>
        {resolved ? (
          <Badge size="compact" tone="success">
            {t("ui.resolved")}
          </Badge>
        ) : (
          item.issues.map(
            /** Runs the item.issues.map; produces <Badge size="compact" tone={issueTone(issue)} key={source(issue)}>{source(issue)}</Badge>. Inputs: issue. Returns: Element. */ (
              issue,
            ) => (
              <Badge size="compact" tone={issueTone(issue)} key={source(issue)}>
                {source(issue)}
              </Badge>
            ),
          )
        )}
      </span>
    </Card>
  );
}

/** Renders VirtualQueueItems using its typed props and shared theme/component contracts; exposes list, listitem semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DocumentationQueueItemsProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
function VirtualQueueItems({
  items,
  activePath,
  onOpenItem,
  busy,
}: DocumentationQueueItemsProps): React.ReactElement {
  const { t } = useTranslation();

  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const [focusPath, setFocusPath] = useState(activePath);
  const activeIndex = items.findIndex(
    /** Runs the items.findIndex callback; produces item.path === activePath. Inputs: item. Returns: boolean. */ (
      item,
    ) => item.path === activePath,
  );
  const requestedIndex = items.findIndex(
    /** Runs the items.findIndex callback; produces item.path === focusPath. Inputs: item. Returns: boolean. */ (
      item,
    ) => item.path === focusPath,
  );
  const focusIndex = requestedIndex >= 0 ? requestedIndex : Math.max(0, activeIndex);
  // Keep the one tab stop mounted even when a mouse scrolls it out of view.
  const rangeExtractor = useCallback(
    /** Runs the memoized useCallback; produces [...new Set([...defaultRangeExtractor(range), focusIndex])].sort((a, b) => a - b). Inputs: range. Returns: number[]. */ (
      range: Parameters<typeof defaultRangeExtractor>[0],
    ): number[] =>
      [...new Set([...defaultRangeExtractor(range), focusIndex])].sort(
        /** Runs the [...new Set([...defaultRangeExtractor(range), focusIndex])].sort; produces a - b. Inputs: a, b. Returns: number. */ (
          a,
          b,
        ) => a - b,
      ),
    [focusIndex],
  );
  const getItemKey = useCallback(
    /** Runs the memoized useCallback; produces items[index]?.path ?? index. Inputs: index. Returns: string | number. */ (
      index: number,
    ): string | number => items[index]?.path ?? index,
    [items],
  );
  const virtualizer = useVirtualizer({
    count: items.length,
    /** Implements getScrollElement within features/Documentation/DocumentationQueueItems; produces scrollRef.current. No arguments. Returns: HTMLDivElement | null. */ getScrollElement:
      () => scrollRef.current,
    /** Implements estimateSize within features/Documentation/DocumentationQueueItems; produces 110. No arguments. Returns: number. */ estimateSize:
      () => 110,
    gap: 8,
    overscan: 6,
    getItemKey,
    rangeExtractor,
    initialRect: { width: 400, height: 500 },
  });
  useEffect(
    /** Runs the lifecycle effect; delegates to virtualizer.scrollToIndex. No arguments. Returns: void; effect only. Guards: activeIndex >= 0. */ () => {
      if (activeIndex >= 0) virtualizer.scrollToIndex(activeIndex, { align: "auto" });
    },
    [activeIndex, virtualizer],
  );
  useLayoutEffect(
    /** Runs the lifecycle effect; delegates to scrollRef.current?.querySelector, button.focus. No arguments. Returns: void; effect only. Guards: !pendingFocus.current; button && items[focusIndex]?.path === pendingFocus.current. Updates: pendingFocus.current. */ () => {
      if (!pendingFocus.current) return;
      const button = scrollRef.current?.querySelector<HTMLButtonElement>(
        `[data-documentation-index="${focusIndex}"] button`,
      );
      if (button && items[focusIndex]?.path === pendingFocus.current) {
        pendingFocus.current = null;
        button.focus({ preventScroll: true });
      }
    },
  );

  /** Implements navigate within features/Documentation/DocumentationQueueItems; delegates to Math.min, Math.max, event.preventDefault, virtualizer.scrollToIndex.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing; !target. Assignments: pendingFocus.current.
   */
  const navigate = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const index =
      event.key === "ArrowDown"
        ? Math.min(items.length - 1, focusIndex + 1)
        : event.key === "ArrowUp"
          ? Math.max(0, focusIndex - 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : -1;
    const target = items[index];
    if (!target) return;
    event.preventDefault();
    pendingFocus.current = target.path;
    setFocusPath(target.path);
    virtualizer.scrollToIndex(index, { align: "auto" });
  };
  return (
    <div ref={scrollRef} className={styles.queueItems} onKeyDown={navigate}>
      <div
        role="list"
        aria-busy={busy || undefined}
        aria-label={t("ui.documentation.work.items")}
        style={{ position: "relative", height: virtualizer.getTotalSize(), flex: "0 0 auto" }}
      >
        {virtualizer.getVirtualItems().map(
          /** Runs the virtualizer.getVirtualItems().map; produces <div key={row.key} role="listitem" aria-posinset={row.index + 1} aria-setsize={items.length} data-index={row.index} data-documentation-index={row.index} ref={v…. Inputs: row. Returns: Element. */ (
            row,
          ) => {
            const item = items[row.index]!;
            return (
              <div
                key={row.key}
                role="listitem"
                aria-posinset={row.index + 1}
                aria-setsize={items.length}
                data-index={row.index}
                data-documentation-index={row.index}
                ref={virtualizer.measureElement}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${row.start}px)`,
                }}
              >
                <QueueCard
                  item={item}
                  busy={busy}
                  active={item.path === activePath}
                  tabIndex={row.index === focusIndex ? 0 : -1}
                  onFocus={
                    /** Handles onFocus for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                      setFocusPath(item.path)
                  }
                  onOpen={
                    /** Runs the onOpen event/render callback; produces onOpenItem(item.path). No arguments. Returns: void; effect only. */ () =>
                      onOpenItem(item.path)
                  }
                />
              </div>
            );
          },
        )}
      </div>
    </div>
  );
}

/** Renders DocumentationQueueItems using its typed props and shared theme/component contracts; exposes list, listitem semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed props input.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on props.items.length >= 100.
 */
export default function DocumentationQueueItems(
  props: DocumentationQueueItemsProps,
): React.ReactElement {
  const { t } = useTranslation();

  if (props.items.length >= 100) return <VirtualQueueItems {...props} />;
  return (
    <div
      className={styles.queueItems}
      role="list"
      aria-busy={props.busy || undefined}
      aria-label={t("ui.documentation.work.items")}
    >
      {props.items.map(
        /** Runs the props.items.map; produces <div role="listitem" aria-posinset={index + 1} aria-setsize={props.items.length} key={item.path}> <QueueCard item={item} busy={props.busy} active={item.path ==…. Inputs: item, index. Returns: Element. */ (
          item,
          index,
        ) => (
          <div
            role="listitem"
            aria-posinset={index + 1}
            aria-setsize={props.items.length}
            key={item.path}
          >
            <QueueCard
              item={item}
              busy={props.busy}
              active={item.path === props.activePath}
              onOpen={
                /** Runs the onOpen event/render callback; produces props.onOpenItem(item.path). No arguments. Returns: void; effect only. */ () =>
                  props.onOpenItem(item.path)
              }
            />
          </div>
        ),
      )}
    </div>
  );
}
