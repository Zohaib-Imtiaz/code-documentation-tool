import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Checkbox from "components/Checkbox/Checkbox";
import Dialog from "components/Dialog/Dialog";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import {
  buildWorkspaceSearchQuery,
  parseWorkspaceSearchQuery,
  type WorkspaceFilterNodeType,
} from "core/WorkspaceFilters/WorkspaceFilters";
import type {
  FilterDraft,
  WorkspaceFiltersDialogProps,
} from "features/WorkspaceFilters/WorkspaceFiltersDialog.d";
import styles from "features/WorkspaceFilters/WorkspaceFiltersDialog.module.css";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Implements draftFromQuery within features/WorkspaceFilters/WorkspaceFiltersDialog; produces { text: criteria.text.join(" "), type: criteria.type, layer: criteria.layer, contentTags: [...criteria.content], ext: criteria.ext, path: criteria.path, name: ….
 * @param query Typed query input.
 * @returns FilterDraft produced by the described calculation or render.
 */
function draftFromQuery(query: string): FilterDraft {
  const criteria = parseWorkspaceSearchQuery(query);
  return {
    text: criteria.text.join(" "),
    type: criteria.type,
    layer: criteria.layer,
    contentTags: [...criteria.content],
    ext: criteria.ext,
    path: criteria.path,
    name: criteria.name,
    undocumented: criteria.undocumented,
    untagged: criteria.untagged,
    unassigned: criteria.unassigned,
  };
}

/** Renders WorkspaceFiltersDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed WorkspaceFiltersDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
export default function WorkspaceFiltersDialog({
  open,
  query,
  onOpenChange,
  onApply,
}: WorkspaceFiltersDialogProps): React.ReactElement | null {
  const { t } = useTranslation();

  const configuration = useApplicationSelector(
    /** Reads state.workspace.configuration for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceConfiguration. */ (
      state,
    ) => state.workspace.configuration,
  );
  const [draft, setDraft] = useState<FilterDraft>(
    /** Runs the useState callback; produces draftFromQuery(query). No arguments. Returns: FilterDraft. */ () =>
      draftFromQuery(query),
  );
  const conditionsId = useId();
  const textInputRef = useRef<HTMLInputElement>(null);
  useEffect(
    /** Runs the lifecycle effect; delegates to draftFromQuery. No arguments. Returns: void; effect only. Guards: open. */ () => {
      if (open) setDraft(draftFromQuery(query));
    },
    [open, query],
  );
  const layerOptions = useMemo(
    /** Runs the memoized useMemo; produces [ { value: "", label: "Any layer" }, ...Object.entries(configuration.layers).map(([value, color]) => ({ value: value.toLowerCase(), label: value, color })), ]. No arguments. Returns: ({ value: string; label: string; color: string; } | { value: string; label: string; })[]. */ () => [
      { value: "", label: t("ui.any.layer") },
      ...Object.entries(configuration.layers).map(
        /** Runs the Object.entries(configuration.layers).map; produces ({ value: value.toLowerCase(), label: value, color }). Inputs: argument1. Returns: { value: string; label: string; color: string; }. */ ([
          value,
          color,
        ]) => ({ value: value.toLowerCase(), label: value, color }),
      ),
    ],
    [configuration.layers, t],
  );
  const contentOptions = useMemo(
    /** Runs the memoized useMemo; produces Object.entries(configuration.contentTags).map(([value, color]) => ({ value: value.toLowerCase(), label: value, color })). No arguments. Returns: { value: string; label: string; color: string; }[]. */ () =>
      Object.entries(configuration.contentTags).map(
        /** Runs the Object.entries(configuration.contentTags).map; produces ({ value: value.toLowerCase(), label: value, color }). Inputs: argument1. Returns: { value: string; label: string; color: string; }. */ ([
          value,
          color,
        ]) => ({ value: value.toLowerCase(), label: value, color }),
      ),
    [configuration.contentTags],
  );

  /** Implements apply within features/WorkspaceFilters/WorkspaceFiltersDialog; delegates to onApply, buildWorkspaceSearchQuery, onOpenChange.
   * @returns No return value; applies the described interaction or side effect.
   */
  const apply = (): void => {
    onApply(buildWorkspaceSearchQuery(draft));
    onOpenChange(false);
  };

  /** Implements clear within features/WorkspaceFilters/WorkspaceFiltersDialog; delegates to draftFromQuery, onApply, onOpenChange.
   * @returns No return value; applies the described interaction or side effect.
   */
  const clear = (): void => {
    setDraft(draftFromQuery(""));
    onApply("");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("ui.filter.workspace")}
      description={t("ui.build.a.precise.workspace.search.without.remembering.command.syntax")}
      initialFocus={textInputRef}
      size="medium"
    >
      <form
        className={styles.form}
        onSubmit={
          /** Runs the onSubmit event/render callback; delegates to event.preventDefault, apply. Inputs: event. Returns: void; effect only. */ (
            event,
          ) => {
            event.preventDefault();
            apply();
          }
        }
      >
        <Field
          label={t("ui.text.search")}
          description={t("ui.matches.node.names.descriptions.and.architectural.purpose")}
        >
          {
            /** Runs the local callback; produces <Input ref={textInputRef} id={controlId} aria-describedby={describedBy} value={draft.text} placeholder="Search name, description, or purpose" onChange={(event)…. Inputs: props. Returns: Element. */ ({
              controlId,
              describedBy,
            }) => (
              <Input
                ref={textInputRef}
                id={controlId}
                aria-describedby={describedBy}
                value={draft.text}
                placeholder={t("ui.search.name.description.or.purpose")}
                onChange={
                  /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                    event,
                  ) => {
                    const value = event.currentTarget.value;
                    setDraft(
                      /** Computes the next Draft state from ({ ...current, text: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                        current,
                      ) => ({ ...current, text: value }),
                    );
                  }
                }
              />
            )
          }
        </Field>
        <div className={styles.grid}>
          <Field labelBehavior="caption" label={t("ui.node.type")}>
            {
              /** Runs the local callback; produces <Select<WorkspaceFilterNodeType> id={controlId} options={[{ value: "", label: "Any type" }, { value: "file", label: "File" }, { value: "folder", label: "Folder…. Inputs: props. Returns: Element. */ ({
                controlId,
                labelId,
              }) => (
                <Select<WorkspaceFilterNodeType>
                  id={controlId}
                  options={[
                    { value: "", label: t("ui.any.type") },
                    { value: "file", label: t("ui.file") },
                    { value: "folder", label: t("ui.folder") },
                  ]}
                  value={draft.type}
                  aria-labelledby={labelId}
                  onValueChange={
                    /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) =>
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, type: value ?? "" }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, type: value ?? "" }),
                      )
                  }
                />
              )
            }
          </Field>
          <Field label={t("ui.name.contains")}>
            {
              /** Runs the local callback; produces <Input id={controlId} value={draft.name} placeholder="config, auth, Button" onChange={(event) => { const value = event.currentTarget.value; setDraft((current) …. Inputs: props. Returns: Element. */ ({
                controlId,
              }) => (
                <Input
                  id={controlId}
                  value={draft.name}
                  placeholder={t("ui.config.auth.button")}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => {
                      const value = event.currentTarget.value;
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, name: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, name: value }),
                      );
                    }
                  }
                />
              )
            }
          </Field>
          <Field
            labelBehavior="caption"
            label={t("ui.architectural.layer")}
            description={t("ui.match.a.single.architectural.layer")}
          >
            {
              /** Runs the local callback; produces <Select id={controlId} options={layerOptions} value={draft.layer} aria-labelledby={labelId} aria-describedby={describedBy} onValueChange={(value) => setDraft((current) => ({ ...current, laye…. Inputs: props. Returns: Element. */ ({
                controlId,
                labelId,
                describedBy,
              }) => (
                <Select
                  id={controlId}
                  options={layerOptions}
                  value={draft.layer}
                  aria-labelledby={labelId}
                  aria-describedby={describedBy}
                  onValueChange={
                    /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) =>
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, layer: value ?? "" }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, layer: value ?? "" }),
                      )
                  }
                />
              )
            }
          </Field>
          <Field
            labelBehavior="caption"
            label={t("ui.content.tags")}
            descriptionPlacement="before"
            description={t("ui.match.any.selected.content.tag")}
          >
            {
              /** Runs the local callback; produces <Select<string> width="fill" id={controlId} mode="multiple" searchable options={contentOptions} value={draft.contentTags} aria-labelledby={labelId} aria-describedby={descri…. Inputs: props. Returns: Element. */ ({
                controlId,
                labelId,
                describedBy,
              }) => (
                <Select<string>
                  width="fill"
                  id={controlId}
                  mode="multiple"
                  searchable
                  options={contentOptions}
                  value={draft.contentTags}
                  aria-labelledby={labelId}
                  aria-describedby={describedBy}
                  onValueChange={
                    /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) =>
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, contentTags: [...value] }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, contentTags: [...value] }),
                      )
                  }
                />
              )
            }
          </Field>
          <Field label={t("ui.extension")}>
            {
              /** Runs the local callback; produces <Input id={controlId} value={draft.ext} placeholder="ts, tsx, py" onChange={(event) => { const value = event.currentTarget.value; setDraft((current) => ({ ...c…. Inputs: props. Returns: Element. */ ({
                controlId,
              }) => (
                <Input
                  id={controlId}
                  value={draft.ext}
                  placeholder={t("ui.ts.tsx.py")}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => {
                      const value = event.currentTarget.value;
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, ext: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, ext: value }),
                      );
                    }
                  }
                />
              )
            }
          </Field>
          <Field label={t("ui.path.contains")}>
            {
              /** Runs the local callback; produces <Input id={controlId} value={draft.path} placeholder="src/components" onChange={(event) => { const value = event.currentTarget.value; setDraft((current) => ({ …. Inputs: props. Returns: Element. */ ({
                controlId,
              }) => (
                <Input
                  id={controlId}
                  value={draft.path}
                  placeholder={t("ui.src.components")}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => {
                      const value = event.currentTarget.value;
                      setDraft(
                        /** Computes the next Draft state from ({ ...current, path: value }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                          current,
                        ) => ({ ...current, path: value }),
                      );
                    }
                  }
                />
              )
            }
          </Field>
        </div>
        <Card
          role="group"
          aria-labelledby={conditionsId}
          tone="subtle"
          padding="compact"
          className={styles.conditions}
        >
          <h3 id={conditionsId} className={styles.conditionsTitle}>
            {t("ui.documentation.and.tagging.conditions")}
          </h3>
          <Checkbox
            checked={draft.undocumented}
            label={t("ui.show.nodes.missing.documentation")}
            onChange={
              /** Handles onChange for the owning control by capturing the checked value before updating state. Inputs: event. Returns: void; effect only. */ (
                event,
              ) => {
                const checked = event.currentTarget.checked;
                setDraft(
                  /** Computes the next Draft state from ({ ...current, undocumented: checked }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                    current,
                  ) => ({ ...current, undocumented: checked }),
                );
              }
            }
          />
          <Checkbox
            checked={draft.untagged}
            label={t("ui.show.nodes.without.content.tags")}
            onChange={
              /** Handles onChange for the owning control by capturing the checked value before updating state. Inputs: event. Returns: void; effect only. */ (
                event,
              ) => {
                const checked = event.currentTarget.checked;
                setDraft(
                  /** Computes the next Draft state from ({ ...current, untagged: checked }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                    current,
                  ) => ({ ...current, untagged: checked }),
                );
              }
            }
          />
          <Checkbox
            checked={draft.unassigned}
            label={t("ui.show.nodes.with.no.architectural.layer")}
            onChange={
              /** Handles onChange for the owning control by capturing the checked value before updating state. Inputs: event. Returns: void; effect only. */ (
                event,
              ) => {
                const checked = event.currentTarget.checked;
                setDraft(
                  /** Computes the next Draft state from ({ ...current, unassigned: checked }); preserves unchanged fields through the returned value. Inputs: current. Returns: the projected value described above. */ (
                    current,
                  ) => ({ ...current, unassigned: checked }),
                );
              }
            }
          />
        </Card>
        <Card tone="subtle" padding="compact" className={styles.conditions}>
          <h3 className={styles.conditionsTitle}>{t("ui.direct.syntax.remains.available")}</h3>
          <code className={styles.syntax}>
            {t(
              "ui.type.file.layer.frontend.content.config.ext.ts.path.src.undocumented.untagged.un",
            )}
          </code>
        </Card>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={clear}>
            {t("ui.clear.filters")}
          </Button>
          <Button
            onClick={
              /** Runs the onClick event/render callback; produces onOpenChange(false). No arguments. Returns: void; effect only. */ () =>
                onOpenChange(false)
            }
          >
            {t("ui.cancel")}
          </Button>
          <Button type="submit" variant="primary">
            {t("ui.apply.filters")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export type { WorkspaceFiltersDialogProps } from "features/WorkspaceFilters/WorkspaceFiltersDialog.d";
