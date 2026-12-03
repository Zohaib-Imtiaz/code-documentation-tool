import Button from "components/Button/Button";
import Dialog from "components/Dialog/Dialog";
import Dropdown from "components/Dropdown/Dropdown";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import SidePane from "components/SidePane/SidePane";
import Tree, { type TreeItemData } from "components/Tree/Tree";
import { useRef, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

const options = [
  { value: "alpha", label: "Alpha" },
  { value: "beta", label: "Beta" },
  { value: "blocked", label: "Blocked", disabled: true },
];
const initialItems: readonly TreeItemData<string>[] = [
  { id: "disabled", label: "Disabled first item", value: "disabled", disabled: true },
  {
    id: "alpha",
    label: "Alpha folder",
    value: "alpha",
    children: [{ id: "alpha-child", label: "Alpha child", value: "alpha-child" }],
  },
  {
    id: "beta",
    label: "Beta folder",
    value: "beta",
    children: [{ id: "beta-child", label: "Beta child", value: "beta-child" }],
  },
];

/** Renders AccessibilityFixtures using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function AccessibilityFixtures(): React.ReactElement {
  const { t } = useTranslation();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [nestedOpen, setNestedOpen] = useState(false);
  const [inlineOpen, setInlineOpen] = useState(false);
  const [items, setItems] = useState(initialItems);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  return (
    <div className="component-card-grid">
      <article className="component-card" aria-labelledby="nested-controls-title">
        <div className="component-card-heading">
          <h3 id="nested-controls-title">{t("ui.nested.controls")}</h3>
        </div>
        <div className="component-card-body">
          <Dropdown
            label={t("ui.nested.control.settings")}
            trigger={
              /** Handles trigger for the owning control through the supplied state/callback contract. Inputs: props. Returns: Element. */ ({
                open,
                toggle,
              }) => (
                <Button aria-expanded={open} onClick={toggle}>
                  {t("ui.open.nested.controls")}
                </Button>
              )
            }
          >
            <div className="stack">
              <Field labelBehavior="caption" label={t("ui.nested.choice")}>
                {
                  /** Runs the local callback; produces <Select {...controlProps} options={options} searchable defaultValue="alpha" />. Inputs: props. Returns: Element. */ ({
                    controlProps,
                  }) => (
                    <Select {...controlProps} options={options} searchable defaultValue="alpha" />
                  )
                }
              </Field>
              <Button
                onClick={
                  /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                    setNestedOpen(true)
                }
              >
                {t("ui.open.nested.modal")}
              </Button>
              <Dialog open={nestedOpen} onOpenChange={setNestedOpen} title={t("ui.nested.modal")}>
                <Input aria-label={t("ui.nested.modal.editor")} />
              </Dialog>
            </div>
          </Dropdown>
          <Button variant="text">{t("ui.after.nested.controls")}</Button>
        </div>
      </article>
      <article className="component-card" aria-labelledby="focus-lifecycle-title">
        <div className="component-card-heading">
          <h3 id="focus-lifecycle-title">{t("ui.dialog.focus.lifecycle")}</h3>
        </div>
        <div className="component-card-body">
          <Button
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setDialogOpen(true)
            }
          >
            {t("ui.open.focus.fixture")}
          </Button>
          <Dialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            title={t("ui.focus.fixture")}
            initialFocus={hiddenRef}
          >
            <div hidden>
              <Input ref={hiddenRef} aria-label={t("ui.hidden.ancestor.input")} />
            </div>
            <fieldset disabled>
              <Input aria-label={t("ui.disabled.fieldset.input")} />
            </fieldset>
            <Field label={t("ui.visible.focus.field")}>
              {
                /** Runs the local callback; produces <Input {...controlProps} />. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => <Input {...controlProps} />
              }
            </Field>
            <Field labelBehavior="caption" label={t("ui.dialog.choice")}>
              {
                /** Runs the local callback; produces <Select {...controlProps} options={options} />. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => <Select {...controlProps} options={options} />
              }
            </Field>
            <Button
              onClick={
                /** Runs the onClick event/render callback; produces event.currentTarget.closest("dialog")?.close(). Inputs: event. Returns: void | undefined. */ (
                  event,
                ) => event.currentTarget.closest("dialog")?.close()
              }
            >
              {t("ui.native.close.fixture")}
            </Button>
          </Dialog>
        </div>
      </article>
      <article className="component-card" aria-labelledby="tree-recovery-title">
        <div className="component-card-heading">
          <h3 id="tree-recovery-title">{t("ui.tree.recovery")}</h3>
        </div>
        <div className="component-card-body stack">
          <Tree
            label={t("ui.recovery.fixture.tree")}
            items={items}
            selectedId={selected}
            onSelectedIdChange={setSelected}
            expandedIds={expanded}
            onExpandedIdsChange={setExpanded}
          />
          <Button
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setExpanded(new Set())
            }
          >
            {t("ui.collapse.fixture.folders")}
          </Button>
          <Button
            onClick={
              /** Runs the onClick event/render callback; produces setItems(items.map((item) => ({ ...item, children: item.children?.filter((child) => child.id !== selected) }))). No arguments. Returns: void; effect only. */ () =>
                setItems(
                  items.map(
                    /** Runs the items.map; produces ({ ...item, children: item.children?.filter((child) => child.id !== selected) }). Inputs: item. Returns: the projected value described above. */ (
                      item,
                    ) => ({
                      ...item,
                      children: item.children?.filter(
                        /** Runs the item.children?.filter; produces child.id !== selected. Inputs: child. Returns: boolean. */ (
                          child,
                        ) => child.id !== selected,
                      ),
                    }),
                  ),
                )
            }
          >
            {t("ui.remove.selected.fixture.child")}
          </Button>
          <Button
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () => {
                setItems(initialItems);
                setSelected(null);
                setExpanded(new Set());
              }
            }
          >
            {t("ui.reset.fixture.tree")}
          </Button>
        </div>
      </article>
      <article className="component-card" aria-labelledby="inline-scope-title">
        <div className="component-card-heading">
          <h3 id="inline-scope-title">{t("ui.inline.pane.scope")}</h3>
        </div>
        <div className="component-card-body stack">
          <Button
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setInlineOpen(true)
            }
          >
            {t("ui.open.inline.fixture.pane")}
          </Button>
          <Field label={t("ui.outside.pane.editor")}>
            {
              /** Runs the local callback; produces <Input {...controlProps} />. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => <Input {...controlProps} />
            }
          </Field>
          <SidePane
            open={inlineOpen}
            mode="inline"
            title={t("ui.inline.fixture.pane")}
            onClose={
              /** Handles onClose for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setInlineOpen(false)
            }
          >
            <Field label={t("ui.inline.pane.editor")}>
              {
                /** Runs the local callback; produces <Input {...controlProps} />. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => <Input {...controlProps} />
              }
            </Field>
          </SidePane>
        </div>
      </article>
    </div>
  );
}
