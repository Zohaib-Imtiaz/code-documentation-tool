import Button from "components/Button/Button";
import Dialog, { AlertDialog } from "components/Dialog/Dialog";
import Dropdown from "components/Dropdown/Dropdown";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import MenuButton, { type MenuItem } from "components/MenuButton/MenuButton";
import SidePane from "components/SidePane/SidePane";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { PlaygroundSectionProps } from "playground/components/ComponentPlaygroundPage.d";
import { DemoCard, PlacementDemo, Section } from "playground/components/PlaygroundSurface";
import { placements } from "playground/components/playground-examples";
import "playground/playground.css";
import { useMemo, useState, type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the overlays component contracts independently of the application.
 * @param props Shared event recorder and bounded example history.
 * @returns Interactive, localized overlays examples with their existing accessible labels.
 */
export default function OverlaysSection({
  appendLog,
}: Pick<PlaygroundSectionProps, "appendLog">): ReactElement {
  const { t } = useTranslation();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [sidePaneOpen, setSidePaneOpen] = useState(false);
  const menuItems: readonly MenuItem[] = useMemo(
    /** Runs the memoized useMemo; produces [ { id: "connect", label: "Connect workspace", onSelect: () => appendLog("Connect selected") }, { id: "rescan", label: "Rescan workspace", onSelect: () => appe…. No arguments. Returns: the projected value described above. */ () => [
      {
        id: "connect",
        label: t("ui.connect.workspace"),
        /** Implements onSelect within playground/components/ComponentPlaygroundPage; produces appendLog("Connect selected"). No arguments. Returns: void; effect only. */ onSelect:
          () => appendLog("Connect selected"),
      },
      {
        id: "rescan",
        label: t("ui.rescan.workspace"),
        /** Implements onSelect within playground/components/ComponentPlaygroundPage; produces appendLog("Rescan selected"). No arguments. Returns: void; effect only. */ onSelect:
          () => appendLog("Rescan selected"),
      },
      {
        id: "disabled",
        label: t("ui.unavailable.action"),
        disabled: true,
        /** Implements onSelect within playground/components/ComponentPlaygroundPage; produces appendLog("Should not run"). No arguments. Returns: void; effect only. */ onSelect:
          () => appendLog("Should not run"),
      },
      {
        id: "delete",
        label: t("ui.delete.workspace"),
        danger: true,
        /** Implements onSelect within playground/components/ComponentPlaygroundPage; produces appendLog("Delete selected"). No arguments. Returns: void; effect only. */ onSelect:
          () => appendLog("Delete selected"),
      },
    ],
    [appendLog, t],
  );
  return (
    <Section
      id="overlays"
      title={t("ui.overlays")}
      description={t("ui.command.menus.form.popovers.modal.focus.and.the.eight.placement.names")}
    >
      <div className="component-card-grid">
        <DemoCard
          id="command-menu"
          title={t("ui.menu.and.dropdown")}
          description={t("ui.roving.focus.and.dismiss.behavior")}
        >
          <div className="toolbar">
            <MenuButton label={t("ui.workspace.actions")} items={menuItems} />
            <Dropdown
              label={t("ui.generic.dropdown")}
              trigger={
                /** Handles trigger for the owning control through the supplied state/callback contract. Inputs: props. Returns: Element. */ ({
                  open,
                  toggle,
                }) => (
                  <Button variant="secondary" onClick={toggle} aria-expanded={open}>
                    {t("ui.generic.dropdown")}
                  </Button>
                )
              }
            >
              <div role="status">{t("ui.dropdown.content")}</div>
            </Dropdown>
          </div>
        </DemoCard>
        <DemoCard
          id="dialogs"
          title={t("ui.dialog.and.alert")}
          description={t("ui.centered.modal.surfaces")}
        >
          <div className="toolbar">
            <Button
              variant="secondary"
              onClick={
                /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                  setDialogOpen(true)
              }
            >
              {t("ui.open.dialog")}
            </Button>
            <Button
              variant="danger"
              onClick={
                /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                  setAlertOpen(true)
              }
            >
              {t("ui.open.alert.dialog")}
            </Button>
          </div>
        </DemoCard>
        <DemoCard
          id="side-pane"
          title={t("ui.side.pane")}
          description={t("ui.initial.focus.escape.and.restore")}
        >
          <Button
            variant="default"
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setSidePaneOpen(true)
            }
          >
            {t("ui.open.side.pane")}
          </Button>
        </DemoCard>
        <DemoCard
          id="placement-matrix"
          title={t("ui.popover.placement")}
          description={t("ui.each.root.is.positioned.relative.to.its.demo.cell")}
          className="span-4"
        >
          <div className="placement-grid">
            {placements.map(
              /** Runs the placements.map; produces <PlacementDemo key={placement} placement={placement} />. Inputs: placement. Returns: Element. */ (
                placement,
              ) => (
                <PlacementDemo key={placement} placement={placement} />
              ),
            )}
          </div>
        </DemoCard>
      </div>
      <Dialog
        open={dialogOpen}
        onOpenChange={
          /** Handles onOpenChange for the owning control through the supplied state/callback contract. Inputs: open. Returns: void; effect only. */ (
            open,
          ) => setDialogOpen(open)
        }
        title={t("ui.component.dialog")}
        description={t(
          "ui.escape.the.close.button.and.focus.restoration.are.part.of.this.contract",
        )}
      >
        <div className="dialog-demo">
          <StatusMessage tone="info">
            {t("ui.this.dialog.uses.native.modal.behavior.where.the.browser.supports.it")}
          </StatusMessage>
          <Field label={t("ui.dialog.value")}>
            {
              /** Runs the local callback; produces <Input id={controlId} defaultValue="Focusable field" />. Inputs: props. Returns: Element. */ ({
                controlId,
              }) => <Input id={controlId} defaultValue="Focusable field" />
            }
          </Field>
          <div className="toolbar">
            <Button
              variant="default"
              onClick={
                /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                  setDialogOpen(false)
              }
            >
              {t("ui.cancel")}
            </Button>
            <Button
              variant="primary"
              onClick={
                /** Runs the onClick event/render callback; delegates to appendLog. No arguments. Returns: void; effect only. */ () => {
                  appendLog("Dialog confirmed");
                  setDialogOpen(false);
                }
              }
            >
              {t("ui.confirm")}
            </Button>
          </div>
        </div>
      </Dialog>
      <AlertDialog
        open={alertOpen}
        onOpenChange={
          /** Handles onOpenChange for the owning control through the supplied state/callback contract. Inputs: open. Returns: void; effect only. */ (
            open,
          ) => setAlertOpen(open)
        }
        title={t("ui.discard.draft")}
        description={t("ui.this.alert.dialog.keeps.backdrop.dismissal.disabled")}
      >
        <div className="dialog-demo">
          <p>{t("ui.the.draft.will.be.removed.from.this.fixture")}</p>
          <div className="toolbar">
            <Button
              variant="default"
              onClick={
                /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                  setAlertOpen(false)
              }
            >
              {t("ui.keep.draft")}
            </Button>
            <Button
              variant="danger"
              onClick={
                /** Runs the onClick event/render callback; delegates to appendLog. No arguments. Returns: void; effect only. */ () => {
                  appendLog("Draft discarded");
                  setAlertOpen(false);
                }
              }
            >
              {t("ui.discard.draft.cb3014")}
            </Button>
          </div>
        </div>
      </AlertDialog>
      <SidePane
        open={sidePaneOpen}
        mode="overlay"
        title={t("ui.review.queue")}
        onClose={
          /** Handles onClose for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
            setSidePaneOpen(false)
        }
      >
        <StatusMessage tone="info">
          {t("ui.the.responsive.feature.pane.will.be.exercised.in.the.feature.playground")}
        </StatusMessage>
        <Button
          variant="text"
          onClick={
            /** Runs the onClick event/render callback; produces appendLog("Pane item opened"). No arguments. Returns: void; effect only. */ () =>
              appendLog("Pane item opened")
          }
        >
          {t("ui.open.queue.item")}
        </Button>
      </SidePane>
    </Section>
  );
}
