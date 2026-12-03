import Icon from "components/Icon/Icon";

import Button from "components/Button/Button";

import Input from "components/Input/Input";

import Popover from "components/Popover/Popover";

import type { SelectProps } from "components/Select/Select.d";

import structureStyles from "components/Select/Select.module.css";

import motionStyles from "animations/component-motion.module.css";

import { bindMotionStyles } from "animations/bind-motion-styles";

import { cx, type RenderOptionState } from "components/shared/types";

import { keyFor } from "components/Select/select-utilities";
import { useSelectModel } from "components/Select/useSelectModel";
import { type ChangeEvent, type CSSProperties, type ReactNode } from "react";
const styles = bindMotionStyles("Select", structureStyles, motionStyles);

/** Renders Select from its typed model and shared component contracts.
 * @param props Consumer-owned values, callbacks and accessibility configuration.
 * @returns The existing semantic component layout with localized presentation.
 */
export default function Select<T>(props: SelectProps<T>): React.ReactElement {
  const {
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
  } = useSelectModel(props);

  /** Renders a decorative option-color marker while leaving the label as the accessible name.
   * @param color Typed color input.
   * @returns ReactNode produced by the described calculation or render.
   */
  const renderColorDot = (color?: string): ReactNode =>
    color ? (
      <span
        data-dv-animation={animation}
        className={styles.colorDot}
        style={{ backgroundColor: color }}
        data-select-color-indicator="true"
        aria-hidden="true"
      />
    ) : null;

  const triggerLabel = props.label ?? props["aria-label"] ?? source("Select option");

  const triggerLabelProps = {
    id: props.id,
    "aria-label": `${triggerLabel}: ${summary}`,
    "aria-labelledby": props["aria-labelledby"]
      ? `${props["aria-labelledby"]} ${valueId}`
      : undefined,
    "aria-describedby": props["aria-describedby"],
    "aria-haspopup": (isPanel ? "dialog" : "listbox") as "dialog" | "listbox",
    "aria-expanded": open,
    "aria-controls": open ? (isPanel ? dialogId : listboxId) : undefined,
    "aria-invalid": props["aria-invalid"],
  };

  const trigger =
    mode === "multiple" ? (
      <div
        data-dv-animation={animation}
        className={cx(
          styles.multiTrigger,
          styles[props.size ?? "default"],
          styles[`width-${width}`],
          props.disabled && styles.multiTriggerDisabled,
          props.className,
        )}
        onClick={
          /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. Guards: !props.disabled. */ () => {
            if (!props.disabled) setOpenState(!open, "trigger");
          }
        }
      >
        {selectedOptions.length ? (
          <span data-dv-animation={animation} className={styles.chips}>
            {selectedOptions.map(
              /** Runs the selectedOptions.map; produces <span className={styles.chip} key={keyFor(option, getOptionKey)}> {renderColorDot(option.color)}<span>{source(option.label)}</span> <button type="button" className={st…. Inputs: option. Returns: Element. */ (
                option,
              ) => (
                <span
                  data-dv-animation={animation}
                  className={styles.chip}
                  key={keyFor(option, getOptionKey)}
                >
                  {renderColorDot(option.color)}
                  <span>{option.label}</span>
                  <button
                    data-dv-animation={animation}
                    type="button"
                    className={styles.chipRemove}
                    aria-label={t("ui.remove.value", { p0: option.label })}
                    disabled={props.disabled}
                    onClick={
                      /** Runs the onClick event/render callback; delegates to event.stopPropagation, removeValue. Inputs: event. Returns: void; effect only. */ (
                        event,
                      ) => {
                        event.stopPropagation();
                        removeValue(option.value);
                      }
                    }
                  >
                    <Icon name="x" size={12} />
                  </button>
                </span>
              ),
            )}
          </span>
        ) : (
          <span data-dv-animation={animation} className={styles.singleValue}>
            {summary}
          </span>
        )}
        <Button
          animation="none"
          startIcon={
            <Icon
              animation={animation === "none" ? "none" : undefined}
              name="chevron-down"
              size={14}
              className={styles.chevron}
            />
          }
          {...triggerLabelProps}
          ref={setTriggerRef}
          variant="text"
          size="compact"
          iconOnly
          disabled={props.disabled}
          className={styles.multiToggle}
          onKeyDown={onTriggerKeyDown}
          onClick={
            /** Runs the onClick event/render callback; delegates to event.stopPropagation. Inputs: event. Returns: void; effect only. */ (
              event,
            ) => {
              event.stopPropagation();
              setOpenState(!open, "trigger");
            }
          }
        ></Button>
      </div>
    ) : (
      <Button
        animation="none"
        endIcon={
          <Icon
            animation={animation === "none" ? "none" : undefined}
            name="chevron-down"
            size={14}
            className={styles.chevron}
          />
        }
        {...triggerLabelProps}
        ref={setTriggerRef}
        variant="default"
        size={props.size}
        disabled={props.disabled}
        className={cx(styles.trigger, styles[`width-${width}`], props.className)}
        onKeyDown={onTriggerKeyDown}
        onClick={
          /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
            setOpenState(!open, "trigger")
        }
      >
        <span data-dv-animation={animation} className={styles.singleValue}>
          {singleSelection ? (
            <>
              {renderColorDot(singleSelection.color)}
              <span>{singleSelection.label}</span>
            </>
          ) : (
            summary
          )}
        </span>
      </Button>
    );

  const panel = (
    <div
      data-dv-animation={animation}
      ref={panelRef}
      id={dialogId}
      className={styles.panel}
      role={isPanel ? "dialog" : undefined}
      aria-label={isPanel ? triggerLabel : undefined}
      aria-labelledby={isPanel ? props["aria-labelledby"] : undefined}
    >
      {props.searchable ? (
        <div data-dv-animation={animation} className={styles.searchRow}>
          <Input
            focusRing="inside"
            ref={searchRef}
            value={query}
            onChange={
              /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. */ (
                event: ChangeEvent<HTMLInputElement>,
              ) => setQuery(event.target.value)
            }
            placeholder={props.searchPlaceholder ?? t("ui.search.options")}
            aria-label={t("ui.search.value", { p0: triggerLabel })}
            aria-labelledby={
              props["aria-labelledby"] ? `${searchLabelId} ${props["aria-labelledby"]}` : undefined
            }
            onKeyDown={onSearchKeyDown}
          />
        </div>
      ) : null}
      <ul
        data-dv-animation={animation}
        ref={listboxRef}
        style={
          {
            "--dv-select-list-height": `${Math.max(32, props.maxDropdownHeight ?? 300)}px`,
          } as CSSProperties
        }
        id={listboxId}
        className={styles.listbox}
        role="listbox"
        aria-label={triggerLabel}
        aria-labelledby={props["aria-labelledby"]}
        aria-multiselectable={mode === "multiple" || undefined}
        aria-required={props.required || undefined}
        aria-activedescendant={
          resolvedActiveKey ? `${id}-option-${encodeURIComponent(resolvedActiveKey)}` : undefined
        }
        tabIndex={0}
        onKeyDown={onListKeyDown}
      >
        {visibleOptions.length
          ? visibleOptions.map(
              /** Runs the visibleOptions.map; produces <div key={optionKey} id={`${id}-option-${encodeURIComponent(optionKey)}`} role="option" aria-selected={selectedOption} aria-disabled={option.disabled || undefi…. Inputs: option. Returns: Element. */ (
                option,
              ) => {
                const optionKey = keyFor(option, getOptionKey);
                const selectedOption =
                  mode === "single" ? optionKey === selectedKey : selectedKeys.has(optionKey);
                const active = optionKey === resolvedActiveKey;
                const state: RenderOptionState<T> = {
                  option,
                  active,
                  selected: selectedOption,
                  disabled: Boolean(option.disabled),
                };
                return (
                  <li
                    data-dv-animation={animation}
                    key={optionKey}
                    id={`${id}-option-${encodeURIComponent(optionKey)}`}
                    role="option"
                    aria-selected={selectedOption}
                    aria-disabled={option.disabled || undefined}
                    className={cx(
                      styles.option,
                      active && styles.active,
                      selectedOption && styles.selected,
                      option.disabled && styles.disabled,
                    )}
                    onMouseEnter={
                      /** Handles onMouseEnter for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. Guards: !option.disabled. */ () => {
                        if (!option.disabled) setActiveKey(optionKey);
                      }
                    }
                    onClick={
                      /** Runs the onClick event/render callback; produces changeValue(option). No arguments. Returns: void; effect only. */ () =>
                        changeValue(option)
                    }
                  >
                    {props.renderOption ? (
                      props.renderOption(state)
                    ) : (
                      <span data-dv-animation={animation} className={styles.optionContent}>
                        {renderColorDot(option.color)}
                        <span data-dv-animation={animation} className={styles.optionText}>
                          <span
                            data-option-typography={props.optionTypography ?? "normal"}
                            className={cx(
                              styles.optionLabel,
                              styles[`typography-${props.optionTypography ?? "normal"}`],
                            )}
                          >
                            {option.label}
                          </span>
                          {option.description ? <small>{option.description}</small> : null}
                        </span>
                      </span>
                    )}
                    <span
                      data-dv-animation={animation}
                      aria-hidden="true"
                      data-select-check="true"
                      className={cx(styles.check, selectedOption && styles.checkSelected)}
                    >
                      {selectedOption ? <Icon name="check" size={13} /> : null}
                    </span>
                  </li>
                );
              },
            )
          : null}
      </ul>
      {!visibleOptions.length ? (
        <div data-dv-animation={animation} className={styles.empty} role="status">
          {t("ui.no.options.found")}
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <span data-dv-animation={animation} id={valueId} className={styles.selectionSummary}>
        {props.required ? t("ui.required") : ""}
        {summary}
      </span>
      {props.searchable ? (
        <span data-dv-animation={animation} id={searchLabelId} className={styles.selectionSummary}>
          {t("ui.search")}
        </span>
      ) : null}
      <Popover
        animation={animation}
        anchorWidth={width}
        open={open}
        onOpenChange={closeFromPopover}
        trigger={trigger}
        returnFocusRef={triggerRef}
        placement={props.placement}
        className={styles.popup}
      >
        {panel}
      </Popover>
      {props.name && mode === "single" ? (
        <input
          type="hidden"
          name={props.name}
          value={selectedKey ?? ""}
          disabled={props.disabled}
        />
      ) : null}
      {props.name && mode === "multiple" ? (
        multiple.length ? (
          multiple.map(
            /** Runs the multiple.map; produces <input key={getOptionKey(value)} type="hidden" name={props.name} value={getOptionKey(value)} disabled={props.disabled} />. Inputs: value. Returns: Element. */ (
              value,
            ) => (
              <input
                key={getOptionKey(value)}
                type="hidden"
                name={props.name}
                value={getOptionKey(value)}
                disabled={props.disabled}
              />
            ),
          )
        ) : (
          <input type="hidden" name={props.name} value="" disabled={props.disabled} />
        )
      ) : null}
    </>
  );
}

export type {
  MultiSelectProps,
  SelectCommonProps,
  SelectProps,
  SingleSelectProps,
} from "components/Select/Select.d";
