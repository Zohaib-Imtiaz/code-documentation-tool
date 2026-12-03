import { useTranslation } from "shared/localization/use-translation";

import { type DismissReason } from "components/Popover/Popover";

import type { MultiSelectProps, SelectProps, SingleSelectProps } from "components/Select/Select.d";

import { moveFocusOutsidePopup, restoreFocus } from "components/shared/focus";

import { findTypeaheadIndex, updateTypeahead } from "components/shared/typeahead";

import { type SelectOption } from "components/shared/types";

import { defaultOptionKey, keyFor, nextEnabled } from "components/Select/select-utilities";
import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

/** Owns Select's state, subscriptions and interaction commands independently of its visual layout.
 * @param props Consumer configuration and callbacks for this component instance.
 * @returns Current view state and actions, without adding DOM or changing consumer ownership.
 */
export function useSelectModel<T>(props: SelectProps<T>) {
  const { t, source } = useTranslation();
  const mode = props.mode ?? "single";
  const animation = props.animation ?? "default";
  const width = props.width ?? "fill";
  const getOptionKey = props.getOptionKey ?? defaultOptionKey<T>;
  const selectedValues =
    mode === "multiple"
      ? ((props.value !== undefined ? props.value : (props.defaultValue ?? [])) as readonly T[])
      : [];
  const selectedSingle =
    mode === "single"
      ? ((props.value !== undefined ? props.value : (props.defaultValue ?? null)) as T | null)
      : null;
  const [internalSingle, setInternalSingle] = useState<T | null>(selectedSingle);
  const [internalMultiple, setInternalMultiple] = useState<readonly T[]>(selectedValues);
  const isSingleControlled = mode === "single" && props.value !== undefined;
  const isMultipleControlled = mode === "multiple" && props.value !== undefined;
  const selected =
    mode === "single" ? (isSingleControlled ? selectedSingle : internalSingle) : undefined;
  const multiple =
    mode === "multiple" ? (isMultipleControlled ? selectedValues : internalMultiple) : [];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ query: "", time: 0 });
  const id = useId().replace(/:/g, "");
  const listboxId = `${id}-listbox`;
  const dialogId = `${id}-panel`;
  const valueId = `${id}-selection`;
  const searchLabelId = `${id}-search-label`;
  const isPanel = mode === "multiple" || props.searchable;
  const { options, filterOption } = props;
  const visibleOptions = useMemo(
    /** Runs the memoized useMemo; produces options.filter((option) => !query || (filterOption ? filterOption(option, query) : source(option.label).toLocaleLowerCase().includes(query.toLowerCase()))). No arguments. Returns: SelectOption<T>[]. */ () =>
      options.filter(
        /** Runs the options.filter; produces !query || (filterOption ? filterOption(option, query) : source(option.label).toLocaleLowerCase().includes(query.toLowerCase())). Inputs: option. Returns: boolean. */ (
          option,
        ) =>
          !query ||
          (filterOption
            ? filterOption(option, query)
            : option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase())),
      ),
    [filterOption, options, query],
  );
  const enabledVisible = visibleOptions.filter(
    /** Runs the visibleOptions.filter; produces !option.disabled. Inputs: option. Returns: boolean. */ (
      option,
    ) => !option.disabled,
  );
  const selectedKey =
    mode === "single" && selected !== null && selected !== undefined
      ? getOptionKey(selected)
      : null;
  const selectedKeys = new Set(
    multiple.map(
      /** Runs the multiple.map; produces getOptionKey(value). Inputs: value. Returns: string. */ (
        value,
      ) => getOptionKey(value),
    ),
  );
  const activeOption =
    enabledVisible.find(
      /** Runs the enabledVisible.find; produces keyFor(option, getOptionKey) === activeKey. Inputs: option. Returns: boolean. */ (
        option,
      ) => keyFor(option, getOptionKey) === activeKey,
    ) ??
    enabledVisible.find(
      /** Runs the enabledVisible.find; produces mode === "single" ? keyFor(option, getOptionKey) === selectedKey : selectedKeys.has(keyFor(option, getOptionKey)). Inputs: option. Returns: boolean. */ (
        option,
      ) =>
        mode === "single"
          ? keyFor(option, getOptionKey) === selectedKey
          : selectedKeys.has(keyFor(option, getOptionKey)),
    ) ??
    enabledVisible[0];
  const resolvedActiveKey = activeOption ? keyFor(activeOption, getOptionKey) : null;
  const selectedOptions = props.options.filter(
    /** Runs the props.options.filter; produces mode === "single" ? keyFor(option, getOptionKey) === selectedKey : selectedKeys.has(keyFor(option, getOptionKey)). Inputs: option. Returns: boolean. */ (
      option,
    ) =>
      mode === "single"
        ? keyFor(option, getOptionKey) === selectedKey
        : selectedKeys.has(keyFor(option, getOptionKey)),
  );
  const summary = selectedOptions.length
    ? selectedOptions
        .map(
          /** Runs the selectedOptions.map; produces option.label. Inputs: option. Returns: string. */ (
            option,
          ) => option.label,
        )
        .join(", ")
    : (props.placeholder ?? source("Select…"));
  const singleSelection = selectedOptions[0];

  /** Assigns the internal trigger and forwarded consumer ref to the same mounted Select control.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on typeof props.ref === "function"; props.ref. Assignments: triggerRef.current, props.ref.current.
   */
  const setTriggerRef = (node: HTMLButtonElement | null): void => {
    triggerRef.current = node;
    if (typeof props.ref === "function") props.ref(node);
    else if (props.ref) props.ref.current = node;
  };
  const onPanelOpen = useEffectEvent(
    /** Runs the lifecycle effect; produces frame. No arguments. Returns: number. */ () => {
      const selectedIndex = selectedKey
        ? enabledVisible.findIndex(
            /** Runs the enabledVisible.findIndex callback; produces keyFor(option, getOptionKey) === selectedKey. Inputs: option. Returns: boolean. */ (
              option,
            ) => keyFor(option, getOptionKey) === selectedKey,
          )
        : -1;
      const activeIndex = activeKey
        ? enabledVisible.findIndex(
            /** Runs the enabledVisible.findIndex callback; produces keyFor(option, getOptionKey) === activeKey. Inputs: option. Returns: boolean. */ (
              option,
            ) => keyFor(option, getOptionKey) === activeKey,
          )
        : -1;
      const index = activeIndex >= 0 ? activeIndex : selectedIndex >= 0 ? selectedIndex : 0;
      const next = enabledVisible[index];
      setActiveKey(next ? keyFor(next, getOptionKey) : null);
      const frame = requestAnimationFrame(
        /** Runs the requestAnimationFrame callback; delegates to searchRef.current?.focus, listboxRef.current?.focus. No arguments. Returns: void; effect only. Guards: props.searchable. */ () => {
          if (props.searchable) searchRef.current?.focus();
          else listboxRef.current?.focus();
        },
      );
      return frame;
    },
  );

  useEffect(
    /** Runs the lifecycle effect; produces () => cancelAnimationFrame(frame). No arguments. Returns: (() => void) | undefined. Guards: !open. */ () => {
      if (!open) return;
      const frame = onPanelOpen();
      return /** Runs the returned cleanup/subscription callback; produces cancelAnimationFrame(frame). No arguments. Returns: void; effect only. */ () =>
        cancelAnimationFrame(frame);
    },
    [open],
  );

  useEffect(
    /** Runs the lifecycle effect; delegates to enabledVisible.some, keyFor. No arguments. Returns: void; effect only. Guards: !activeKey || enabledVisible.some((option) => keyFor(option, getOptionKey) === activeKey). */ () => {
      if (
        !activeKey ||
        enabledVisible.some(
          /** Runs the enabledVisible.some; produces keyFor(option, getOptionKey) === activeKey. Inputs: option. Returns: boolean. */ (
            option,
          ) => keyFor(option, getOptionKey) === activeKey,
        )
      )
        return;
      setActiveKey(enabledVisible[0] ? keyFor(enabledVisible[0], getOptionKey) : null);
    },
    [activeKey, enabledVisible, getOptionKey],
  );

  /** Updates controlled/uncontrolled Select opening and restores focus only for dismissal reasons that require it.
   * @param next Typed next input.
   * @param reason Typed reason input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !next; reason === "escape" || reason === "trigger" || reason === "programmatic".
   */
  const setOpenState = (next: boolean, reason: DismissReason | "trigger"): void => {
    setOpen(next);
    if (!next) {
      setQuery("");
      props.onOpenChange?.(false, reason);
      if (reason === "escape" || reason === "trigger" || reason === "programmatic")
        restoreFocus(triggerRef.current);
    } else {
      props.onOpenChange?.(true, reason);
    }
  };

  /** Adapts shared Popover dismissal into the Select state and focus contract.
   * @param next Typed next input.
   * @param reason Typed reason input.
   * @returns No return value; applies the described interaction or side effect.
   */
  const closeFromPopover = (next: boolean, reason: DismissReason): void =>
    setOpenState(next, reason);
  const onDisabledClose = useEffectEvent(
    /** Runs the lifecycle effect; produces props.onOpenChange?.(false, "programmatic"). No arguments. Returns: void | undefined. */ () =>
      props.onOpenChange?.(false, "programmatic"),
  );

  useEffect(
    /** Runs the lifecycle effect; delegates to onDisabledClose. No arguments. Returns: void; effect only. Guards: props.disabled && open. */ () => {
      if (props.disabled && open) {
        setOpen(false);
        setQuery("");
        onDisabledClose();
      }
    },
    [props.disabled, open],
  );

  /** Updates the selected enabled option using single/multiple mode semantics, preserving typed consumer values.
   * @param option Typed option input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on option.disabled || props.disabled; mode === "single"; !isSingleControlled.
   */
  const changeValue = (option: SelectOption<T>): void => {
    if (option.disabled || props.disabled) return;
    const optionKey = keyFor(option, getOptionKey);
    if (mode === "single") {
      if (!isSingleControlled) setInternalSingle(option.value);
      (props as SingleSelectProps<T>).onValueChange?.(option.value);
      if (props.closeOnSelect !== false) setOpenState(false, "programmatic");
    } else {
      const current = [...multiple];
      const existing = current.findIndex(
        /** Runs the current.findIndex callback; produces getOptionKey(value) === optionKey. Inputs: value. Returns: boolean. */ (
          value,
        ) => getOptionKey(value) === optionKey,
      );
      const next =
        existing >= 0
          ? current.filter(
              /** Runs the current.filter; produces index !== existing. Inputs: _, index. Returns: boolean. */ (
                _,
                index,
              ) => index !== existing,
            )
          : [...current, option.value];
      if (!isMultipleControlled) setInternalMultiple(next);
      (props as MultiSelectProps<T>).onValueChange?.(next);
    }
  };

  /** Removes one selected value from multiselect chips without toggling the dropdown or erasing other selections.
   * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on mode !== "multiple" || props.disabled; !isMultipleControlled.
   */
  const removeValue = (value: T): void => {
    if (mode !== "multiple" || props.disabled) return;
    const valueKey = getOptionKey(value);
    const next = multiple.filter(
      /** Runs the multiple.filter; produces getOptionKey(candidate) !== valueKey. Inputs: candidate. Returns: boolean. */ (
        candidate,
      ) => getOptionKey(candidate) !== valueKey,
    );
    if (!isMultipleControlled) setInternalMultiple(next);
    (props as MultiSelectProps<T>).onValueChange?.(next);
    restoreFocus(triggerRef.current);
  };

  /** Moves Select’s active enabled option through wrapping arrows or absolute first/last positions.
   * @param direction Typed direction input.
   * @param absolute Typed absolute input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !next.
   */
  const moveActive = (direction: 1 | -1, absolute?: "first" | "last"): void => {
    const currentIndex = resolvedActiveKey
      ? enabledVisible.findIndex(
          /** Runs the enabledVisible.findIndex callback; produces keyFor(option, getOptionKey) === resolvedActiveKey. Inputs: option. Returns: boolean. */ (
            option,
          ) => keyFor(option, getOptionKey) === resolvedActiveKey,
        )
      : -1;
    const start =
      absolute === "first"
        ? 0
        : absolute === "last"
          ? enabledVisible.length - 1
          : currentIndex + direction;
    const nextIndex =
      absolute === "first"
        ? nextEnabled(enabledVisible, 0, 1)
        : absolute === "last"
          ? nextEnabled(enabledVisible, enabledVisible.length - 1, -1)
          : nextEnabled(enabledVisible, start, direction);
    const next = enabledVisible[nextIndex];
    if (!next) return;
    setActiveKey(keyFor(next, getOptionKey));
    requestAnimationFrame(
      /** Runs the requestAnimationFrame callback; produces document.getElementById(`${id}-option-${encodeURIComponent(keyFor(next, getOptionKey))}`)?.scrollIntoView({ block: "nearest" }). No arguments. Returns: void | undefined. */ () =>
        document
          .getElementById(`${id}-option-${encodeURIComponent(keyFor(next, getOptionKey))}`)
          ?.scrollIntoView({ block: "nearest" }),
    );
  };

  /** Selects the current enabled active option through the same value-change path as pointer activation.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on option.
   */
  const selectActive = (): void => {
    const option = visibleOptions.find(
      /** Runs the visibleOptions.find; produces keyFor(item, getOptionKey) === resolvedActiveKey. Inputs: item. Returns: boolean. */ (
        item,
      ) => keyFor(item, getOptionKey) === resolvedActiveKey,
    );
    if (option) changeValue(option);
  };

  /** Closes a nonmodal Select and moves focus to the previous/next control relative to its trigger.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on moveFocusOutsidePopup(triggerRef.current, panelRef.current, event.shiftKey).
   */
  const leaveWithTab = (event: KeyboardEvent<HTMLElement>): void => {
    if (moveFocusOutsidePopup(triggerRef.current, panelRef.current, event.shiftKey))
      event.preventDefault();
    setOpen(false);
    setQuery("");
    props.onOpenChange?.(false, "programmatic");
  };

  /** Handles trigger opening, option navigation and activation keys without interfering with modified or unrelated input.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on props.disabled; event.key === "Enter" || event.key === " " || event.key === "ArrowDown" || event.key === …; !open.
   */
  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (props.disabled) return;
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key === "ArrowDown" ||
      event.key === "ArrowUp"
    ) {
      event.preventDefault();
      if (!open) {
        if (event.key === "ArrowUp") {
          const last = enabledVisible[enabledVisible.length - 1];
          setActiveKey(last ? keyFor(last, getOptionKey) : null);
        }
        setOpenState(true, "trigger");
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpenState(false, "escape");
    }
  };

  /** Handles list navigation, selection, typeahead and Tab exit for the active popup.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on event.key === "ArrowDown"; event.key === "ArrowUp"; event.key === "Home".
   */
  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>): void => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveActive(1, "first");
    } else if (event.key === "End") {
      event.preventDefault();
      moveActive(-1, "last");
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectActive();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpenState(false, "escape");
    } else if (event.key === "Tab") {
      leaveWithTab(event);
    } else if (
      event.key.length === 1 &&
      /\S/.test(event.key) &&
      !props.searchable &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const query = updateTypeahead(typeahead.current, event.key, Date.now());
      const index = findTypeaheadIndex(
        enabledVisible.map(
          /** Runs the enabledVisible.map; produces option.label. Inputs: option. Returns: string. */ (
            option,
          ) => option.label,
        ),
        enabledVisible.findIndex(
          /** Runs the enabledVisible.findIndex callback; produces keyFor(option, getOptionKey) === resolvedActiveKey. Inputs: option. Returns: boolean. */ (
            option,
          ) => keyFor(option, getOptionKey) === resolvedActiveKey,
        ),
        query,
      );
      const found = enabledVisible[index];
      if (found) {
        event.preventDefault();
        setActiveKey(keyFor(found, getOptionKey));
      }
    }
  };

  /** Keeps searchable input editing native while routing navigation and selection keys to enabled options.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on event.key === "ArrowDown"; event.key === "ArrowUp"; event.key === "Enter" && !event.nativeEvent.isComposing.
   */
  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      listboxRef.current?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1, "last");
      listboxRef.current?.focus();
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      selectActive();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpenState(false, "escape");
    } else if (event.key === "Tab" && event.shiftKey) {
      leaveWithTab(event);
    }
  };
  return {
    t,
    source,
    mode,
    animation,
    width,
    getOptionKey,
    multiple,
    open,
    query,
    setQuery,
    setActiveKey,
    triggerRef,
    listboxRef,
    searchRef,
    panelRef,
    id,
    listboxId,
    dialogId,
    valueId,
    searchLabelId,
    isPanel,
    visibleOptions,
    selectedKey,
    selectedKeys,
    resolvedActiveKey,
    selectedOptions,
    summary,
    singleSelection,
    setTriggerRef,
    setOpenState,
    closeFromPopover,
    changeValue,
    removeValue,
    onTriggerKeyDown,
    onListKeyDown,
    onSearchKeyDown,
  };
}
