import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { findTypeaheadIndex, updateTypeahead } from "components/shared/typeahead";
import { cx } from "components/shared/types";
import { getTreeNavigationAction, resolveTreeFocus } from "components/Tree/tree-navigation";
import type { TreeFocusState } from "components/Tree/tree-navigation.d";
import type {
  FlatItem,
  TreeItemData,
  TreeItemRenderState,
  TreeProps,
} from "components/Tree/Tree.d";
import structureStyles from "components/Tree/Tree.module.css";
import TreeItem from "components/TreeItem/TreeItem";
import { directionalNavigationKey } from "core/Localization/navigation-direction";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("Tree", structureStyles, motionStyles);

/** Flattens only expanded tree branches while preserving parent identity, levels and sibling position/set-size metadata.
 * @param items Ordered consumer items; their identity and order determine rendered or navigation positions.
 * @param expanded Typed expanded input.
 * @param level Typed level input; defaults to 1.
 * @param parentId Typed parentId input; defaults to null.
 * @param result Typed result input; defaults to [].
 * @returns FlatItem<T>[] produced by the described calculation or render.
 */
function flatten<T>(
  items: readonly TreeItemData<T>[],
  expanded: ReadonlySet<string>,
  level = 1,
  parentId: string | null = null,
  result: FlatItem<T>[] = [],
): FlatItem<T>[] {
  items.forEach(
    /** Runs the items.forEach; delegates to Boolean, expanded.has, result.push, flatten. Inputs: item, index. Returns: void; effect only. Guards: hasChildren && isExpanded. */ (
      item,
      index,
    ) => {
      const hasChildren = Boolean(item.children?.length);
      const isExpanded = hasChildren && expanded.has(item.id);
      result.push({
        item,
        level,
        parentId,
        hasChildren,
        expanded: isExpanded,
        position: index + 1,
        setSize: items.length,
      });
      if (hasChildren && isExpanded)
        flatten(item.children ?? [], expanded, level + 1, item.id, result);
    },
  );
  return result;
}

/** Projects rendered tree rows into the shared keyboard navigation contract.
 * @param rows Typed rows input.
 * @returns { id: string; label: string; parentId: string | null; hasChildren: boolean; expanded: boolean; disabled: boolean | undefined; }[] produced by the described calculation or render.
 */
function toNavigationRows<T>(rows: readonly FlatItem<T>[]) {
  return rows.map(
    /** Runs the rows.map; produces ({ id: row.item.id, label: row.item.label, parentId: row.parentId, hasChildren: row.hasChildren, expanded: row.expanded, disabled: row.item.disabled }). Inputs: row. Returns: the projected value described above. */ (
      row,
    ) => ({
      id: row.item.id,
      label: row.item.label,
      parentId: row.parentId,
      hasChildren: row.hasChildren,
      expanded: row.expanded,
      disabled: row.item.disabled,
    }),
  );
}

/** Renders Tree using its typed props and shared theme/component contracts; exposes tree semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed TreeProps<T> fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on focusState.rows !== navigationRows || focusState.id !== resolvedFocus.
 */
export default function Tree<T>({
  animation = "default",
  items,
  selectedId,
  defaultSelectedId = null,
  onSelectedIdChange,
  expandedIds,
  defaultExpandedIds = new Set(),
  onExpandedIdsChange,
  renderItem,
  renderIcon,
  renderMeta,
  label,
  className,
}: TreeProps<T>): React.ReactElement {
  const { language } = useTranslation();
  const [internalSelected, setInternalSelected] = useState(defaultSelectedId);
  const [internalExpanded, setInternalExpanded] = useState<ReadonlySet<string>>(defaultExpandedIds);
  const controlledSelected = selectedId !== undefined;
  const controlledExpanded = expandedIds !== undefined;
  const selected = controlledSelected ? (selectedId ?? null) : internalSelected;
  const expanded = expandedIds ?? internalExpanded;
  const flat = useMemo(
    /** Runs the memoized useMemo; produces flatten(items, expanded). No arguments. Returns: FlatItem<T>[]. */ () =>
      flatten(items, expanded),
    [expanded, items],
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ query: "", time: 0 });
  const navigationRows = useMemo(
    /** Runs the memoized useMemo; produces toNavigationRows(flat). No arguments. Returns: the projected value described above. */ () =>
      toNavigationRows(flat),
    [flat],
  );
  const [focusState, setFocusState] = useState<TreeFocusState>(
    /** Runs the useState callback; produces ({ id: selectedId ?? defaultSelectedId ?? items[0]?.id ?? null, rows: navigationRows }). No arguments. Returns: the projected value described above. */ () => ({
      id: selectedId ?? defaultSelectedId ?? items[0]?.id ?? null,
      rows: navigationRows,
    }),
  );
  const resolvedFocus = resolveTreeFocus(
    navigationRows,
    focusState.id ?? selected,
    focusState.rows,
  );
  if (focusState.rows !== navigationRows || focusState.id !== resolvedFocus)
    setFocusState({ id: resolvedFocus, rows: navigationRows });

  /** Updates the tree’s internal keyboard-focus target while preserving the previously visible row model.
   * @param id Typed id input.
   * @returns No return value; applies the described interaction or side effect.
   */
  const setFocusedId = (id: string): void =>
    setFocusState(
      /** Computes the next FocusState state from ({ ...current, id }); preserves unchanged fields through the returned value. Inputs: current. Returns: { id: string; rows: readonly TreeNavigationRow[]; }. */ (
        current,
      ) => ({ ...current, id }),
    );
  const rootId = useId().replace(/:/g, "");
  useEffect(
    /** Runs the lifecycle effect; produces () => cancelAnimationFrame(frame). No arguments. Returns: (() => void) | undefined. Guards: !resolvedFocus || document.activeElement !== rootRef.current. */ () => {
      if (!resolvedFocus || document.activeElement !== rootRef.current) return;
      const frame = requestAnimationFrame(
        /** Runs the requestAnimationFrame callback; produces document.getElementById(`${rootId}-item-${encodeURIComponent(resolvedFocus)}`)?.scrollIntoView({ block: "nearest" }). No arguments. Returns: void | undefined. */ () =>
          document
            .getElementById(`${rootId}-item-${encodeURIComponent(resolvedFocus)}`)
            ?.scrollIntoView({ block: "nearest" }),
      );
      return /** Runs the returned cleanup/subscription callback; produces cancelAnimationFrame(frame). No arguments. Returns: void; effect only. */ () =>
        cancelAnimationFrame(frame);
    },
    [resolvedFocus, rootId],
  );
  const activeDomId = resolvedFocus
    ? `${rootId}-item-${encodeURIComponent(resolvedFocus)}`
    : undefined;

  /** Updates uncontrolled selection when applicable and always notifies the controlled selection consumer.
   * @param id Typed id input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !controlledSelected.
   */
  const updateSelected = (id: string): void => {
    if (!controlledSelected) setInternalSelected(id);
    onSelectedIdChange?.(id);
    setFocusedId(id);
  };

  /** Updates uncontrolled expansion when applicable and publishes a fresh set to the controlled consumer.
   * @param id Typed id input.
   * @param nextExpanded Typed nextExpanded input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on nextExpanded; !controlledExpanded.
   */
  const updateExpanded = (id: string, nextExpanded: boolean): void => {
    const next = new Set(expanded);
    if (nextExpanded) next.add(id);
    else next.delete(id);
    if (!controlledExpanded) setInternalExpanded(next);
    onExpandedIdsChange?.(next);
  };

  /** Implements onKeyDown within components/Tree/Tree; delegates to ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter", " ", "*"].includes, event.preventDefault, getTreeNavigationAction, updateSelected, flat.find.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey ||…; resolvedFocus && ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Ente…; action.
   */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (
      event.target !== event.currentTarget ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.nativeEvent.isComposing
    )
      return;
    if (
      resolvedFocus &&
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
      resolvedFocus,
      directionalNavigationKey(event.key, language),
    );
    if (action) {
      event.preventDefault();
      if (action.type === "focus") setFocusedId(action.id);
      if (action.type === "select") updateSelected(action.id);
      if (action.type === "toggle") {
        const entry = flat.find(
          /** Runs the flat.find; produces candidate.item.id === action.id. Inputs: candidate. Returns: boolean. */ (
            candidate,
          ) => candidate.item.id === action.id,
        );
        if (entry) {
          if (event.key === "Enter") updateSelected(action.id);
          updateExpanded(action.id, !entry.expanded);
        }
      }
      if (action.type === "expand-siblings") {
        const next = new Set(expanded);
        action.ids.forEach(
          /** Runs the action.ids.forEach; produces next.add(id). Inputs: id. Returns: Set<string>. */ (
            id,
          ) => next.add(id),
        );
        if (!controlledExpanded) setInternalExpanded(next);
        onExpandedIdsChange?.(next);
      }
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      const query = updateTypeahead(typeahead.current, event.key, Date.now());
      const index = findTypeaheadIndex(
        navigationRows.map(
          /** Runs the navigationRows.map; produces row.disabled ? "" : row.label. Inputs: row. Returns: string. */ (
            row,
          ) => (row.disabled ? "" : row.label),
        ),
        navigationRows.findIndex(
          /** Runs the navigationRows.findIndex callback; produces row.id === resolvedFocus. Inputs: row. Returns: boolean. */ (
            row,
          ) => row.id === resolvedFocus,
        ),
        query,
      );
      const found = navigationRows[index];
      if (found) {
        event.preventDefault();
        setFocusedId(found.id);
      }
    }
  };
  return (
    <div
      data-dv-animation={animation}
      ref={rootRef}
      className={cx(styles.tree, className)}
      role="tree"
      aria-label={label}
      aria-activedescendant={activeDomId}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      {flat.map(
        /** Runs the flat.map; produces <TreeItem key={entry.item.id} id={`${rootId}-item-${encodeURIComponent(entry.item.id)}`} label={entry.item.label} level={entry.level} position={entry.position}…. Inputs: entry. Returns: Element. */ (
          entry,
        ) => {
          const isFocused = entry.item.id === resolvedFocus;
          const isSelected = entry.item.id === selected;
          const content = renderItem?.({
            item: entry.item,
            focused: isFocused,
            selected: isSelected,
            expanded: entry.expanded,
            level: entry.level,
          }) ?? <span>{entry.item.label}</span>;
          const renderState: TreeItemRenderState<T> = {
            item: entry.item,
            focused: isFocused,
            selected: isSelected,
            expanded: entry.expanded,
            level: entry.level,
          };
          return (
            <TreeItem
              key={entry.item.id}
              id={`${rootId}-item-${encodeURIComponent(entry.item.id)}`}
              label={entry.item.label}
              level={entry.level}
              position={entry.position}
              setSize={entry.setSize}
              selected={isSelected}
              focused={isFocused}
              disabled={entry.item.disabled}
              expanded={entry.hasChildren ? entry.expanded : undefined}
              density="compact"
              onSelect={
                /** Runs the onSelect event/render callback; produces updateSelected(entry.item.id). No arguments. Returns: void; effect only. */ () =>
                  updateSelected(entry.item.id)
              }
              onToggle={
                entry.hasChildren
                  ? /** Runs the local callback; produces updateExpanded(entry.item.id, !entry.expanded). No arguments. Returns: void; effect only. */ () =>
                      updateExpanded(entry.item.id, !entry.expanded)
                  : undefined
              }
              icon={renderIcon?.(renderState)}
              metadata={renderMeta?.(renderState)}
            >
              {content}
            </TreeItem>
          );
        },
      )}
    </div>
  );
}

export type { TreeItemData, TreeItemRenderState, TreeProps } from "components/Tree/Tree.d";
