import { useTranslation } from "shared/localization/use-translation";

import Icon from "components/Icon/Icon";

import Badge from "components/Badge/Badge";

import Button from "components/Button/Button";

import Card from "components/Card/Card";

import ColorInput from "components/ColorInput/ColorInput";

import EmptyState from "components/EmptyState/EmptyState";

import ExpandableCard from "components/ExpandableCard/ExpandableCard";

import Field from "components/Field/Field";

import Input from "components/Input/Input";

import type { WorkspaceRule } from "core/Workspace/Workspace";

import type {
  RuleCardProps,
  RuleColumnProps,
  RuleField,
} from "features/Toolbar/TagManagerDialog.d";

import styles from "features/Toolbar/TagManagerDialog.module.css";

import { useState } from "react";

const EMPTY_RULE: WorkspaceRule = { names: [], paths: [], extensions: [] };

/** Implements parseRuleValues within features/Toolbar/TagManagerDialog; produces value.split(",").map((entry) => entry.trim()).filter((entry) => { const key = entry.toLowerCase(); if (!key || seen.has(key)) return false; seen.add(key); retu….
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string[] produced by the described calculation or render.
 */
function parseRuleValues(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(",")
    .map(
      /** Runs the value.split(",").map; produces entry.trim(). Inputs: entry. Returns: string. */ (
        entry,
      ) => entry.trim(),
    )
    .filter(
      /** Runs the value.split(",").map((entry) => entry.trim()).filter; produces false or true. Inputs: entry. Returns: boolean. Guards: !key || seen.has(key). */ (
        entry,
      ) => {
        const key = entry.toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      },
    );
}

/** Renders RuleCard using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed RuleCardProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
function RuleCard({
  kind,
  name,
  color,
  rule,
  onColorChange,
  onRuleChange,
  onRemove,
}: RuleCardProps): React.ReactElement {
  const { t } = useTranslation();

  const fields: Array<{ field: RuleField; label: string; placeholder: string }> = [
    {
      field: "names",
      label: t("ui.files.folders.globs"),
      placeholder: t("ui.config.dockerfile.src.config"),
    },
    {
      field: "paths",
      label: t("ui.associated.paths"),
      placeholder: t("ui.packages.web.docker.containers"),
    },
    { field: "extensions", label: t("ui.extensions"), placeholder: t("ui.ts.tsx.json") },
  ];
  const ruleCount = rule.names.length + rule.paths.length + rule.extensions.length;

  return (
    <div className={styles.ruleCard} data-tag-rule-kind={kind} data-tag-rule-name={name}>
      <ExpandableCard
        density="default"
        title={
          <span className={styles.cardTitle}>
            <span className={styles.swatch} style={{ backgroundColor: color }} aria-hidden="true" />
            <span>{name}</span>
          </span>
        }
        summary={t("tags.rules", { count: ruleCount })}
        actions={
          <div className={styles.ruleActions}>
            <ColorInput
              size="default"
              value={color}
              title={t("ui.change.value.color", { p0: name })}
              aria-label={t("ui.value.color", { p0: name })}
              onChange={
                /** Runs the onChange event/render callback; produces onColorChange(event.currentTarget.value). Inputs: event. Returns: void; effect only. */ (
                  event,
                ) => onColorChange(event.currentTarget.value)
              }
            />
            <Button
              startIcon={<Icon name="trash" size={16} />}
              iconOnly
              size="default"
              variant="danger"
              aria-label={t("ui.remove.value.value", {
                p0: kind === "layer" ? "architectural layer" : "content tag",
                p1: name,
              })}
              onClick={onRemove}
            ></Button>
          </div>
        }
      >
        <div className={styles.ruleFields}>
          {fields.map(
            /** Runs the fields.map; produces <Field label={label} variant="caption" key={field}>{({ controlId, labelId }) => <Input id={controlId} size="compact" value={rule[field].join(", ")} placeholder…. Inputs: props. Returns: Element. */ ({
              field,
              label,
              placeholder,
            }) => {
              return (
                <Field label={label} variant="caption" key={field}>
                  {
                    /** Runs the local callback; produces <Input id={controlId} size="compact" value={rule[field].join(", ")} placeholder={placeholder} aria-labelledby={labelId} onChange={(event) => onRuleChange({ ...…. Inputs: props. Returns: Element. */ ({
                      controlId,
                      labelId,
                    }) => (
                      <Input
                        id={controlId}
                        size="compact"
                        value={rule[field].join(", ")}
                        placeholder={placeholder}
                        aria-labelledby={labelId}
                        onChange={
                          /** Runs the onChange event/render callback; produces onRuleChange({ ...rule, [field]: parseRuleValues(event.currentTarget.value) }). Inputs: event. Returns: void; effect only. */ (
                            event,
                          ) =>
                            onRuleChange({
                              ...rule,
                              [field]: parseRuleValues(event.currentTarget.value),
                            })
                        }
                      />
                    )
                  }
                </Field>
              );
            },
          )}
        </div>
      </ExpandableCard>
    </div>
  );
}

/** Renders RuleColumn using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed RuleColumnProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export function RuleColumn({
  kind,
  title,
  description,
  values,
  rules,
  defaultColor,
  onChange,
  onError,
  onRequestRemove,
}: RuleColumnProps): React.ReactElement {
  const { t } = useTranslation();

  const [name, setName] = useState("");
  const [color, setColor] = useState(defaultColor);

  /** Implements add within features/Toolbar/TagManagerDialog; delegates to name.trim, onError, [...Object.keys(values), ...Object.keys(rules)] .find, Object.keys, onChange.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !nextName; duplicate.
   */
  const add = (): void => {
    const nextName = name.trim();
    if (!nextName) {
      onError(`Enter a ${kind === "layer" ? "layer" : "content tag"} name before adding one.`);
      return;
    }
    const duplicate = [...Object.keys(values), ...Object.keys(rules)].find(
      /** Runs the [...Object.keys(values), ...Object.keys(rules)] .find; produces existing.trim().toLowerCase() === nextName.toLowerCase(). Inputs: existing. Returns: boolean. */ (
        existing,
      ) => existing.trim().toLowerCase() === nextName.toLowerCase(),
    );
    if (duplicate) {
      onError(`'${duplicate}' already exists. Names are case-insensitive.`);
      return;
    }
    onChange(
      { ...values, [nextName]: color },
      { ...rules, [nextName]: structuredClone(EMPTY_RULE) },
    );
    setName("");
    onError("");
  };

  return (
    <Card
      as="section"
      tone="raised"
      padding="compact"
      focusHighlight
      className={styles.column}
      aria-labelledby={`${kind}-rules-title`}
    >
      <header className={styles.columnHeader}>
        <div>
          <h3 id={`${kind}-rules-title`}>{title}</h3>
          <p>{description}</p>
        </div>
        <Badge size="compact" tone="neutral">
          {Object.keys(values).length}
        </Badge>
      </header>
      <div className={styles.list}>
        {Object.entries(values).map(
          /** Runs the Object.entries(values).map; produces <RuleCard key={label} kind={kind} name={label} color={entryColor} rule={rules[label] ?? EMPTY_RULE} onColorChange={(nextColor) => onChange({ ...values, [label]…. Inputs: argument1. Returns: Element. */ ([
            label,
            entryColor,
          ]) => (
            <RuleCard
              key={label}
              kind={kind}
              name={label}
              color={entryColor}
              rule={rules[label] ?? EMPTY_RULE}
              onColorChange={
                /** Runs the onColorChange event/render callback; produces onChange({ ...values, [label]: nextColor }, rules). Inputs: nextColor. Returns: void; effect only. */ (
                  nextColor,
                ) => onChange({ ...values, [label]: nextColor }, rules)
              }
              onRuleChange={
                /** Runs the onRuleChange event/render callback; produces onChange(values, { ...rules, [label]: nextRule }). Inputs: nextRule. Returns: void; effect only. */ (
                  nextRule,
                ) => onChange(values, { ...rules, [label]: nextRule })
              }
              onRemove={
                /** Runs the onRemove event/render callback; requests confirmation for label. No arguments. Returns: void; effect only. */ () =>
                  onRequestRemove(label)
              }
            />
          ),
        )}
        {!Object.keys(values).length ? (
          <EmptyState
            size="compact"
            title={t("ui.no.entries.configured")}
            description={t("ui.add.a.value.below.to.define.its.matching.rules", {
              p0: kind === "layer" ? "layer" : "content tag",
            })}
          />
        ) : null}
      </div>
      <div className={styles.addRow} data-tag-add-kind={kind}>
        <Field
          className={styles.addName}
          label={t("ui.new.value.name", { p0: title.toLowerCase() })}
        >
          {
            /** Runs the local callback; produces <Input id={controlId} value={name} placeholder={kind === "layer" ? "Layer name (e.g. Frontend)" : "Content tag (e.g. Config)"} aria-labelledby={labelId} onChan…. Inputs: props. Returns: Element. */ ({
              controlId,
              labelId,
            }) => (
              <Input
                id={controlId}
                value={name}
                placeholder={
                  kind === "layer"
                    ? t("ui.layer.name.e.g.frontend")
                    : t("ui.content.tag.e.g.config")
                }
                aria-labelledby={labelId}
                onChange={
                  /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                    event,
                  ) => setName(event.currentTarget.value)
                }
                onKeyDown={
                  /** Runs the onKeyDown event/render callback; delegates to event.preventDefault, add. Inputs: event. Returns: void; effect only. Guards: event.key === "Enter". */ (
                    event,
                  ) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      add();
                    }
                  }
                }
              />
            )
          }
        </Field>
        <Field className={styles.addColor} label={t("ui.color")}>
          {
            /** Runs the local callback; produces <ColorInput id={controlId} value={color} aria-labelledby={labelId} onChange={(event) => setColor(event.currentTarget.value)} />. Inputs: props. Returns: Element. */ ({
              controlId,
              labelId,
            }) => (
              <ColorInput
                id={controlId}
                value={color}
                aria-labelledby={labelId}
                onChange={
                  /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                    event,
                  ) => setColor(event.currentTarget.value)
                }
              />
            )
          }
        </Field>
        <Button className={styles.addButton} size="compact" variant="secondary" onClick={add}>
          {kind === "layer" ? t("ui.add.layer") : t("ui.add.content.tag")}
        </Button>
      </div>
    </Card>
  );
}
