import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import EmptyState from "components/EmptyState/EmptyState";
import Input from "components/Input/Input";
import SidePane from "components/SidePane/SidePane";
import {
  filterDocumentationWorkItems,
  getDocumentationScopeRoot,
  stabilizeDocumentationWorkItems,
} from "core/Documentation/Documentation";
import { findWorkspaceTreeNode } from "core/WorkspaceTree/WorkspaceTree";
import styles from "features/Documentation/Documentation.module.css";
import DocumentationLoading from "features/Documentation/DocumentationLoading";
import type {
  DocumentationQueueContentProps,
  DocumentationQueueProps,
} from "features/Documentation/DocumentationQueue.d";
import DocumentationQueueItems from "features/Documentation/DocumentationQueueItems";
import { useDocumentation } from "features/Documentation/use-documentation";
import { useEffect, useMemo, useRef, useState } from "react";
import { documentationController } from "runtime/documentation-controller";
import { appendApplicationLog } from "runtime/feedback-controller";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

const EMPTY_ITEMS = Object.freeze([]);

/** Renders DocumentationQueue using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Queue item commands and selection callback.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
export default function DocumentationQueue({
  onOpenItem,
  commands,
}: DocumentationQueueProps): React.ReactElement | null {
  const open = useApplicationSelector(
    /** Reads state.documentation.queue.open for the React subscription without mutating the published snapshot. Inputs: state. Returns: boolean. */ (
      state,
    ) => state.documentation.queue.open,
  );
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  return open || mounted ? (
    <DocumentationQueueContent
      onOpenItem={onOpenItem}
      commands={commands}
      onAfterClose={
        /** Releases queue subscriptions only after the shared pane finishes its exit. No arguments. Returns: void. */ () =>
          setMounted(false)
      }
    />
  ) : null;
}

/** Renders DocumentationQueueContent using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DocumentationQueueProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 * @remarks Remains mounted only through the shared pane's exit, then releases its subscriptions.
 */
function DocumentationQueueContent({
  onOpenItem,
  commands,
  onAfterClose,
}: DocumentationQueueContentProps): React.ReactElement | null {
  const { t } = useTranslation();

  const controller = commands ?? documentationController;
  const log = commands?.log ?? appendApplicationLog;
  const tree = useApplicationSelector(
    /** Reads state.tree for the React subscription without mutating the published snapshot. Inputs: state. Returns: TreeUiState. */ (
      state,
    ) => state.tree,
  );
  const configuration = useApplicationSelector(
    /** Reads state.workspace.configuration for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceConfiguration. */ (
      state,
    ) => state.workspace.configuration,
  );
  const queue = useApplicationSelector(
    /** Reads state.documentation.queue for the React subscription without mutating the published snapshot. Inputs: state. Returns: the projected value described above. */ (
      state,
    ) => state.documentation.queue,
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const fallbackRoot = getDocumentationScopeRoot(
    tree.treeData,
    queue.scope,
    tree.selectedPath,
    tree.focusRootPath,
  );
  const root = queue.rootPath ? findWorkspaceTreeNode(tree.treeData, queue.rootPath) : fallbackRoot;
  const documentation = useDocumentation(root, configuration);
  const allItems = documentation.result?.items ?? EMPTY_ITEMS;
  useEffect(
    /** Runs the lifecycle effect; delegates to controller.initializeQueueOrder. No arguments. Returns: void; effect only. Guards: root && documentation.result. */ () => {
      if (root && documentation.result)
        controller.initializeQueueOrder(root.path, documentation.result.items);
    },
    [controller, root, documentation.result],
  );
  const stableItems = useMemo(
    /** Runs the memoized useMemo; produces stabilizeDocumentationWorkItems( allItems, queue.orderedPaths, queue.activePath, queue.activeSnapshot, ). No arguments. Returns: readonly DocumentationWorkItem[]. */ () =>
      stabilizeDocumentationWorkItems(
        allItems,
        queue.orderedPaths,
        queue.activePath,
        queue.activeSnapshot,
      ),
    [allItems, queue.activePath, queue.activeSnapshot, queue.orderedPaths],
  );
  const items = useMemo(
    /** Runs the memoized useMemo; produces filterDocumentationWorkItems(stableItems, queue.query). No arguments. Returns: DocumentationWorkItem[]. */ () =>
      filterDocumentationWorkItems(stableItems, queue.query),
    [queue.query, stableItems],
  );
  const unresolvedItems = useMemo(
    /** Runs the memoized useMemo; produces filterDocumentationWorkItems(allItems, queue.query). No arguments. Returns: DocumentationWorkItem[]. */ () =>
      filterDocumentationWorkItems(allItems, queue.query),
    [allItems, queue.query],
  );
  const visibleActiveIndex = queue.activePath
    ? items.findIndex(
        /** Runs the items.findIndex callback; produces item.path === queue.activePath. Inputs: item. Returns: boolean. */ (
          item,
        ) => item.path === queue.activePath,
      )
    : -1;

  useEffect(
    /** Runs the lifecycle effect; produces undefined or () => cancelAnimationFrame(frame). No arguments. Returns: (() => void) | undefined. Guards: !queue.open. */ () => {
      if (!queue.open) return undefined;
      const frame = requestAnimationFrame(
        /** Focuses the queue without scrolling its animating layout or the workspace. No arguments. Returns: void. */ () =>
          searchRef.current?.focus({ preventScroll: true }),
      );
      return /** Runs the returned cleanup/subscription callback; produces cancelAnimationFrame(frame). No arguments. Returns: void; effect only. */ () =>
        cancelAnimationFrame(frame);
    },
    [queue.open],
  );

  const scopeTitle =
    queue.scope === "current"
      ? "Current directory"
      : queue.scope === "focused"
        ? "Focused directory"
        : "Entire workspace";

  /** Implements openItem within features/Documentation/DocumentationQueue; delegates to items.find, controller.setActiveQueueItem, items.findIndex, onOpenItem, appendApplicationLog.
   * @param path Root-relative node or asset path used by this operation.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on documentation.status !== "ready".
   */
  const openItem = (path: string): void => {
    if (documentation.status !== "ready") return;
    const item =
      items.find(
        /** Runs the items.find; produces candidate.path === path. Inputs: candidate. Returns: boolean. */ (
          candidate,
        ) => candidate.path === path,
      ) ?? null;
    controller.setActiveQueueItem(
      path,
      items.findIndex(
        /** Runs the items.findIndex callback; produces candidate.path === path. Inputs: candidate. Returns: boolean. */ (
          candidate,
        ) => candidate.path === path,
      ),
      item,
    );
    onOpenItem(path);
    log(`Opened documentation work item '${path}'.`);
  };
  const nextIndex =
    visibleActiveIndex >= 0
      ? visibleActiveIndex + 1
      : queue.activeIndex >= 0
        ? Math.min(queue.activeIndex, items.length)
        : 0;

  /** Implements openNext within features/Documentation/DocumentationQueue; delegates to appendApplicationLog, openItem.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !next.
   */
  const openNext = (): void => {
    const next = items[nextIndex];
    if (!next) {
      log("Documentation work queue is complete for the current scope.");
      return;
    }
    openItem(next.path);
  };

  return (
    <SidePane
      open={queue.open}
      mode="inline"
      size="wide"
      variant="edge"
      title={t("ui.documentation.work.queue")}
      description={t("ui.resolve.documentation.and.tagging.problems.without.leaving.the.workspace")}
      onClose={
        /** Runs the onClose event/render callback; produces controller.closeQueue(). No arguments. Returns: void; effect only. */ () =>
          controller.closeQueue()
      }
      onAfterClose={onAfterClose}
      className={styles.queuePane}
      bodyPadding="none"
      footer={
        <Button
          size="compact"
          variant="primary"
          disabled={documentation.status !== "ready" || !items[nextIndex]}
          onClick={openNext}
        >
          {t("ui.next.problem")}
        </Button>
      }
      bodyClassName={styles.queueBody}
    >
      <Card tone="subtle" padding="compact" className={styles.queueSummary} aria-live="polite">
        <div>
          <strong>{scopeTitle}</strong>
          <Badge size="compact" tone={unresolvedItems.length ? "warning" : "success"}>
            {!documentation.result
              ? t("ui.calculating")
              : queue.query && unresolvedItems.length !== allItems.length
                ? t("ui.value.of.value.open", { p0: unresolvedItems.length, p1: allItems.length })
                : t("ui.value.open", { p0: unresolvedItems.length })}
          </Badge>
        </div>
        <p>{root ? t("ui.scope.value", { p0: root.path }) : t("ui.no.workspace.loaded")}</p>
      </Card>
      <Input
        ref={searchRef}
        type="search"
        className={styles.queueSearch}
        allowClear
        onClear={
          /** Runs the onClear event/render callback; produces controller.setQueueQuery(""). No arguments. Returns: void; effect only. */ () =>
            controller.setQueueQuery("")
        }
        placeholder={t("ui.search.path.name.or.issue")}
        aria-label={t("ui.search.documentation.work.queue")}
        value={queue.query}
        onChange={
          /** Runs the onChange event/render callback; produces controller.setQueueQuery(event.currentTarget.value). Inputs: event. Returns: void; effect only. */ (
            event,
          ) => controller.setQueueQuery(event.currentTarget.value)
        }
      />
      {documentation.refreshing ? (
        <DocumentationLoading root={root} configuration={configuration} snapshot={documentation} />
      ) : null}
      {!documentation.result ? (
        <DocumentationLoading root={root} configuration={configuration} snapshot={documentation} />
      ) : !root || !items.length ? (
        <div className={styles.queueItems}>
          {!root ? (
            <EmptyState
              size="compact"
              title={t("ui.no.workspace.loaded.999fed")}
              description={t("ui.load.a.workspace.before.using.the.documentation.work.queue")}
            />
          ) : (
            <EmptyState
              size="compact"
              title={
                queue.query ? t("ui.no.matching.work.items") : t("ui.documentation.queue.is.clear")
              }
              description={
                queue.query
                  ? t("ui.try.a.different.path.name.or.issue")
                  : t("ui.there.are.no.unresolved.documentation.items.in.this.scope")
              }
            />
          )}
        </div>
      ) : (
        <DocumentationQueueItems
          busy={documentation.status !== "ready"}
          items={items}
          activePath={queue.activePath}
          onOpenItem={openItem}
        />
      )}
    </SidePane>
  );
}

export type { DocumentationQueueProps } from "features/Documentation/DocumentationQueue.d";
