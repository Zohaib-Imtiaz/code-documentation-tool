import { useVirtualizer } from "@tanstack/react-virtual";
import Badge from "components/Badge/Badge";
import WorkspaceIcon from "components/Icon/WorkspaceIcon";
import { getTreeNavigationAction, resolveTreeFocus } from "components/Tree/tree-navigation";
import TreeItem from "components/TreeItem/TreeItem";
import { findTypeaheadIndex, updateTypeahead } from "components/shared/typeahead";
import type { CustomIconMap } from "core/IconTheme/custom-icons";
import { directionalNavigationKey } from "core/Localization/navigation-direction";
import { getWorkspaceFilterEvaluation } from "core/WorkspaceFilters/filter-evaluation-cache";
import type {
  WorkspaceTreeFocusState,
  WorkspaceTreeProps,
} from "features/WorkspaceTree/WorkspaceTree.d";
import styles from "features/WorkspaceTree/WorkspaceTree.module.css";
import {
  buildVisibleTreeModel,
  type VisibleTreeRow,
} from "features/WorkspaceTree/visible-tree-model";
import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { WorkspaceCommands } from "runtime/workspace-commands.d";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Renders TreeRow using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed { row: VisibleTreeRow; domId: string; active: boolean; selected: boolean; commands: WorkspaceCommands; iconTheme: string; customIconMap: CustomIconMap; layerColors: Record<string, string>; } fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
function TreeRow({
  row,
  domId,
  active,
  selected,
  commands,
  iconTheme,
  customIconMap,
  layerColors,
}: {
  row: VisibleTreeRow;
  domId: string;
  active: boolean;
  selected: boolean;
  commands: WorkspaceCommands;
  iconTheme: string;
  customIconMap: CustomIconMap;
  layerColors: Record<string, string>;
}): React.ReactElement {
  const { t } = useTranslation();

  return (
    <TreeItem
      id={domId}
      label={row.node.name}
      nodePath={row.node.path}
      level={row.depth + 1}
      position={row.position}
      setSize={row.setSize}
      selected={selected}
      focused={active}
      expanded={row.isFolder ? row.isExpanded : undefined}
      onSelect={
        /** Runs the onSelect event/render callback; produces commands.selectNode?.(row.node.path). No arguments. Returns: void | undefined. */ () =>
          commands.selectNode?.(row.node.path)
      }
      onToggle={
        row.isFolder
          ? /** Runs the local callback; produces commands.toggleFolder?.(row.node.path). No arguments. Returns: void | undefined. */ () =>
              commands.toggleFolder?.(row.node.path)
          : undefined
      }
      metadata={
        <Badge
          title={row.node.layer || t("ui.unassigned")}
          size="compact"
          tone={row.node.layer ? "primary" : "muted"}
          color={row.node.layer ? layerColors[row.node.layer] : undefined}
        >
          {row.node.layer || t("ui.unassigned")}
        </Badge>
      }
      icon={
        <WorkspaceIcon
          node={row.node}
          expanded={row.isExpanded}
          theme={iconTheme}
          customMap={customIconMap}
        />
      }
      onIconClick={
        row.isFolder
          ? /** Toggles the owned folder through the shared icon slot without embedding an interactive wrapper in the label. No arguments. Returns: void; effect only. */ () =>
              commands.toggleFolder?.(row.node.path)
          : undefined
      }
    >
      {row.node.name}
    </TreeItem>
  );
}

/** Renders WorkspaceTree using its typed props and shared theme/component contracts; exposes status, presentation semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed WorkspaceTreeProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on focusState.rows !== navigationRows || focusState.requestedPath !== requestedPath || focus…; !treeData; !model.rows.length.
 */
export default function WorkspaceTree({
  scrollContainer,
  commands,
}: WorkspaceTreeProps): React.ReactElement {
  const { t, language } = useTranslation();

  const treeData = useApplicationSelector(
    /** Reads state.tree.treeData for the React subscription without mutating the published snapshot. Inputs: state. Returns: DirectoryNode | null. */ (
      state,
    ) => state.tree.treeData,
  );
  const expandedFolders = useApplicationSelector(
    /** Reads state.tree.expandedFolders for the React subscription without mutating the published snapshot. Inputs: state. Returns: Record<string, boolean>. */ (
      state,
    ) => state.tree.expandedFolders,
  );
  const selectedPath = useApplicationSelector(
    /** Reads state.tree.selectedPath for the React subscription without mutating the published snapshot. Inputs: state. Returns: string | null. */ (
      state,
    ) => state.tree.selectedPath,
  );
  const keyboardFocusPath = useApplicationSelector(
    /** Reads state.tree.keyboardFocusPath for the React subscription without mutating the published snapshot. Inputs: state. Returns: string | null. */ (
      state,
    ) => state.tree.keyboardFocusPath,
  );
  const focusRootPath = useApplicationSelector(
    /** Reads state.tree.focusRootPath for the React subscription without mutating the published snapshot. Inputs: state. Returns: string | null. */ (
      state,
    ) => state.tree.focusRootPath,
  );
  const iconTheme = useApplicationSelector(
    /** Reads state.user.settings.iconTheme for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.user.settings.iconTheme,
  );
  const customIconMap = useApplicationSelector(
    /** Reads state.user.settings.customIconMap for the React subscription without mutating the published snapshot. Inputs: state. Returns: CustomIconMap. */ (
      state,
    ) => state.user.settings.customIconMap,
  );
  const layerColors = useApplicationSelector(
    /** Reads state.workspace.configuration.layers for the React subscription without mutating the published snapshot. Inputs: state. Returns: Record<string, string>. */ (
      state,
    ) => state.workspace.configuration.layers,
  );
  const criteria = useApplicationSelector(
    /** Reads state.filters.criteria for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceFilterCriteria. */ (
      state,
    ) => state.filters.criteria,
  );
  const evaluator = useMemo(
    /** Runs the memoized useMemo; produces getWorkspaceFilterEvaluation(criteria, layerColors, treeData). No arguments. Returns: WorkspaceFilterEvaluation. */ () =>
      getWorkspaceFilterEvaluation(criteria, layerColors, treeData),
    [criteria, layerColors, treeData],
  );
  const model = useMemo(
    /** Runs the memoized useMemo; produces buildVisibleTreeModel(treeData, { expandedFolders, selectedPath: null, focusRootPath, matches: evaluator.matchesNode, hasMatch: evaluator.hasMatch, }). No arguments. Returns: VisibleTreeModel. */ () =>
      buildVisibleTreeModel(treeData, {
        expandedFolders,
        selectedPath: null,
        focusRootPath,
        matches: evaluator.matchesNode,
        hasMatch: evaluator.hasMatch,
      }),
    [treeData, expandedFolders, focusRootPath, evaluator],
  );

  const rowVirtualizer = useVirtualizer({
    count: model.rows.length,
    /** Implements getScrollElement within features/WorkspaceTree/WorkspaceTree; produces scrollContainer. No arguments. Returns: HTMLElement. */ getScrollElement:
      () => scrollContainer,
    /** Implements estimateSize within features/WorkspaceTree/WorkspaceTree; produces 28. No arguments. Returns: number. */ estimateSize:
      () => 28,
    overscan: 8,
    /** Implements getItemKey within features/WorkspaceTree/WorkspaceTree; produces model.rows[index]?.node.path ?? index. Inputs: index. Returns: string. */ getItemKey:
      (index) => model.rows[index]?.node.path ?? index,
  });
  const treeId = useId().replace(/:/g, "");
  const domId = useCallback(
    /** Runs the memoized useCallback; produces `${treeId}-item-${encodeURIComponent(path)}`. Inputs: path. Returns: string. */ (
      path: string,
    ): string => `${treeId}-item-${encodeURIComponent(path)}`,
    [treeId],
  );
  const navigationRows = useMemo(
    /** Runs the memoized useMemo; produces model.rows.map((row) => ({ id: row.node.path, label: row.node.name, parentId: row.parentPath, hasChildren: row.isFolder, expanded: row.isExpanded })). No arguments. Returns: { id: string; label: string; parentId: string | null; hasChildren: boolean; expanded: boolean; }[]. */ () =>
      model.rows.map(
        /** Runs the model.rows.map; produces ({ id: row.node.path, label: row.node.name, parentId: row.parentPath, hasChildren: row.isFolder, expanded: row.isExpanded }). Inputs: row. Returns: { id: string; label: string; parentId: string | null; hasChildren: boolean; expanded: boolean; }. */ (
          row,
        ) => ({
          id: row.node.path,
          label: row.node.name,
          parentId: row.parentPath,
          hasChildren: row.isFolder,
          expanded: row.isExpanded,
        }),
      ),
    [model.rows],
  );
  const requestedPath = keyboardFocusPath ?? selectedPath;
  const [focusState, setFocusState] = useState<WorkspaceTreeFocusState>(
    /** Runs the useState callback; produces ({ id: requestedPath, requestedPath, rows: navigationRows }). No arguments. Returns: the projected value described above. */ () => ({
      id: requestedPath,
      requestedPath,
      rows: navigationRows,
    }),
  );
  const focusTarget = requestedPath === focusState.requestedPath ? focusState.id : requestedPath;
  const focusedPath = resolveTreeFocus(navigationRows, focusTarget, focusState.rows);
  if (
    focusState.rows !== navigationRows ||
    focusState.requestedPath !== requestedPath ||
    focusState.id !== focusedPath
  )
    setFocusState({ id: focusedPath, requestedPath, rows: navigationRows });
  const typeahead = useRef({ query: "", time: 0 });
  const virtualItems = rowVirtualizer.getVirtualItems();
  const renderedFocus = virtualItems.some(
    /** Runs the virtualItems.some; produces model.rows[item.index]?.node.path === focusedPath. Inputs: item. Returns: boolean. */ (
      item,
    ) => model.rows[item.index]?.node.path === focusedPath,
  )
    ? focusedPath
    : null;

  /** Implements focusRow within features/WorkspaceTree/WorkspaceTree; delegates to model.rows.findIndex, commands.selectNode, commands.setKeyboardFocus, rowVirtualizer.scrollToIndex, scrollContainer.focus.
   * @param path Root-relative node or asset path used by this operation.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on index < 0.
   */
  const focusRow = (path: string): void => {
    const index = model.rows.findIndex(
      /** Runs the model.rows.findIndex callback; produces row.node.path === path. Inputs: row. Returns: boolean. */ (
        row,
      ) => row.node.path === path,
    );
    if (index < 0) return;
    commands.selectNode?.(path);
    commands.setKeyboardFocus?.(path);
    rowVirtualizer.scrollToIndex(index, { align: "auto" });
    scrollContainer.focus({ preventScroll: true });
  };
  useLayoutEffect(
    /** Runs the lifecycle effect; produces () => scrollContainer.removeAttribute("aria-activedescendant"). No arguments. Returns: () => void. Guards: renderedFocus; focusedPath && focusedPath !== keyboardFocusPath. Updates: scrollContainer.tabIndex. */ () => {
      scrollContainer.tabIndex = 0;
      if (renderedFocus)
        scrollContainer.setAttribute("aria-activedescendant", domId(renderedFocus));
      else scrollContainer.removeAttribute("aria-activedescendant");
      if (focusedPath && focusedPath !== keyboardFocusPath)
        commands.setKeyboardFocus?.(focusedPath);
      return /** Runs the returned cleanup/subscription callback; produces scrollContainer.removeAttribute("aria-activedescendant"). No arguments. Returns: void; effect only. */ () =>
        scrollContainer.removeAttribute("aria-activedescendant");
    },
    [
      commands,
      domId,
      focusedPath,
      navigationRows,
      renderedFocus,
      scrollContainer,
      keyboardFocusPath,
    ],
  );
  useEffect(
    /** Runs the lifecycle effect; produces () => { scrollContainer.removeEventListener("focus", onFocus); scrollContainer.removeEventListener("keydown", onKeyDown); }. No arguments. Returns: () => void. */ () => {
      /** Implements onFocus within features/WorkspaceTree/WorkspaceTree; delegates to model.rows.findIndex, rowVirtualizer.scrollToIndex.
       * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
       * @returns No return value; applies the described interaction or side effect.
       * @remarks Branches on event.target !== scrollContainer || !focusedPath.
       */
      const onFocus = (event: FocusEvent): void => {
        if (event.target !== scrollContainer || !focusedPath) return;
        const index = model.rows.findIndex(
          /** Runs the model.rows.findIndex callback; produces row.node.path === focusedPath. Inputs: row. Returns: boolean. */ (
            row,
          ) => row.node.path === focusedPath,
        );
        rowVirtualizer.scrollToIndex(index, { align: "auto" });
      };

      /** Implements onKeyDown within features/WorkspaceTree/WorkspaceTree; delegates to ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter", " ", "*"].includes, event.preventDefault, getTreeNavigationAction, focusRow, commands.selectNode.
       * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
       * @returns No return value; applies the described interaction or side effect.
       * @remarks Branches on event.target !== scrollContainer || event.ctrlKey || event.altKey || event.metaKey || eve…; focusedPath && ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter"…; action.
       */
      const onKeyDown = (event: KeyboardEvent): void => {
        if (
          event.target !== scrollContainer ||
          event.ctrlKey ||
          event.altKey ||
          event.metaKey ||
          event.isComposing
        )
          return;
        if (
          focusedPath &&
          [
            "ArrowDown",
            "ArrowUp",
            "ArrowRight",
            "ArrowLeft",
            "Home",
            "End",
            "Enter",
            " ",
            "*",
          ].includes(event.key)
        )
          event.preventDefault();
        const action = getTreeNavigationAction(
          navigationRows,
          focusedPath,
          directionalNavigationKey(event.key, language),
        );
        if (action) {
          event.preventDefault();
          if (action.type === "focus") focusRow(action.id);
          if (action.type === "select") commands.selectNode?.(action.id);
          if (action.type === "toggle") commands.toggleFolder?.(action.id);
          if (action.type === "expand-siblings")
            action.ids.forEach(
              /** Runs the action.ids.forEach; delegates to model.rows.find, commands.toggleFolder. Inputs: id. Returns: void; effect only. Guards: !model.rows.find((row) => row.node.path === id)?.isExpanded. */ (
                id,
              ) => {
                if (
                  !model.rows.find(
                    /** Runs the model.rows.find; produces row.node.path === id. Inputs: row. Returns: boolean. */ (
                      row,
                    ) => row.node.path === id,
                  )?.isExpanded
                )
                  commands.toggleFolder?.(id);
              },
            );
        } else if (event.key.length === 1 && /\S/.test(event.key)) {
          const query = updateTypeahead(typeahead.current, event.key, Date.now());
          const index = findTypeaheadIndex(
            navigationRows.map(
              /** Runs the navigationRows.map; produces row.label. Inputs: row. Returns: string. */ (
                row,
              ) => row.label,
            ),
            navigationRows.findIndex(
              /** Runs the navigationRows.findIndex callback; produces row.id === focusedPath. Inputs: row. Returns: boolean. */ (
                row,
              ) => row.id === focusedPath,
            ),
            query,
          );
          const found = navigationRows[index];
          if (found) {
            event.preventDefault();
            focusRow(found.id);
          }
        }
      };
      scrollContainer.addEventListener("focus", onFocus);
      scrollContainer.addEventListener("keydown", onKeyDown);
      return /** Runs the returned cleanup/subscription callback; delegates to scrollContainer.removeEventListener. No arguments. Returns: void; effect only. */ () => {
        scrollContainer.removeEventListener("focus", onFocus);
        scrollContainer.removeEventListener("keydown", onKeyDown);
      };
    },
  );

  if (!treeData) {
    return (
      <div className={styles.empty}>
        {t("ui.no.workspace.structure.loaded")}
        <br />
        {t("ui.connect.workspace.or.load.template")}
      </div>
    );
  }

  if (!model.rows.length) {
    return (
      <div role="status" className={styles.empty}>
        {t("ui.no.workspace.items.match.the.active.search.and.filters")}
      </div>
    );
  }

  return (
    <div
      className={styles.root}
      role="presentation"
      style={{
        height: `${rowVirtualizer.getTotalSize()}px`,
        position: "relative",
        width: "100%",
      }}
    >
      {virtualItems.map(
        /** Runs the virtualItems.map; produces ( <div key={virtualRow.key} data-index={virtualRow.index} ref={rowVirtualizer.measureElement} style={{ position: "absolute", top: 0, left: 0, width: "100%", tr…. Inputs: virtualRow. Returns: Element. */ (
          virtualRow,
        ) => {
          const row = model.rows[virtualRow.index];
          return (
            <div
              key={virtualRow.key}
              data-index={virtualRow.index}
              ref={rowVirtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              <TreeRow
                row={row}
                domId={domId(row.node.path)}
                active={row.node.path === renderedFocus}
                selected={row.node.path === selectedPath}
                commands={commands}
                iconTheme={iconTheme}
                customIconMap={customIconMap}
                layerColors={layerColors}
              />
            </div>
          );
        },
      )}
    </div>
  );
}
