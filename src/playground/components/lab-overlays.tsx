import Button from "components/Button/Button";
import Dialog, { AlertDialog } from "components/Dialog/Dialog";
import type { DialogHeight, DialogSize } from "components/Dialog/Dialog.d";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Icon from "components/Icon/Icon";
import Input from "components/Input/Input";
import Modal from "components/Modal/Modal";
import SidePane from "components/SidePane/SidePane";
import Snackbar from "components/Snackbar/Snackbar";
import {
  choice,
  enumValue,
  exampleCode,
  flag,
  numberControl,
  propCode,
  revealAnimations,
  textControl,
} from "playground/components/lab-helpers";
import { popoverEntries } from "playground/components/lab-popovers";
import type { LabEntry } from "playground/components/lab.d";

const stateImport = 'import { useState } from "react";';
const buttonImport = 'import Button from "components/Button/Button";';
const surfaceAnimations = ["default", "fade", "slide", "none"] as const;

/** Creates an independent modal fixture with real focus, keyboard dismissal and size controls.
 * @param name Public dialog export being exercised.
 * @returns A configurable entry with equivalent controlled consumer code.
 */
function dialogEntry(name: "Dialog" | "Modal" | "AlertDialog"): LabEntry {
  return {
    name,
    controls: [
      flag("open"),
      choice("size", ["default", "medium", "large", "wide", "full"]),
      choice("height", ["content", "tall", "viewport"]),
      choice("animation", surfaceAnimations),
      textControl("title", `${name} example`),
      choice("closeIcon", ["close", "minimize"]),
      flag("closeDisabled"),
      flag("closeOnEscape", true),
      ...(name === "AlertDialog" ? [] : [flag("closeOnBackdrop", true)]),
    ],
    /** Builds the selected shared surface without mounting another application or feature. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const Component = name === "Modal" ? Modal : name === "AlertDialog" ? AlertDialog : Dialog;
      const closeName = v.closeIcon === "minimize" ? "minimize" : "x";
      const iconCode = ` closeIcon={<Icon name="${closeName}" size={16} />}`;
      const props = {
        closeLabel: v.closeIcon === "minimize" ? "Minimize dialog" : "Close dialog",
        size: enumValue<DialogSize>(v, "size"),
        height: enumValue<DialogHeight>(v, "height"),
        animation: enumValue<"default" | "fade" | "slide" | "none">(v, "animation"),
        title: String(v.title),
        closeDisabled: Boolean(v.closeDisabled),
        closeOnEscape: Boolean(v.closeOnEscape),
        ...(name === "AlertDialog" ? {} : { closeOnBackdrop: Boolean(v.closeOnBackdrop) }),
      };
      return {
        preview: (
          <>
            <Button
              onClick={
                /** Opens only this configured preview surface. Returns: void. */ () =>
                  change("open", true)
              }
            >
              Open {name}
            </Button>
            <Component
              {...props}
              closeIcon={<Icon name={closeName} size={16} />}
              open={Boolean(v.open)}
              onOpenChange={
                /** Preserves the shared dismissal reason while updating configured visibility. Inputs: next open state. Returns: void. */ (
                  next,
                ) => change("open", next)
              }
            >
              <Input
                aria-label="Example dialog field"
                placeholder="Test focus and keyboard navigation"
              />
              <Button
                variant="secondary"
                onClick={
                  /** Closes only this preview surface. Returns: void. */ () =>
                    change("open", false)
                }
              >
                Close example
              </Button>
            </Component>
          </>
        ),
        code: exampleCode(
          name === "AlertDialog" ? "{ AlertDialog }" : name,
          name === "Modal" ? "components/Modal/Modal" : "components/Dialog/Dialog",
          `<><Button onClick={() => setOpen(true)}>Open ${name}</Button><${name} ${propCode(props)}${iconCode} open={open} onOpenChange={setOpen}><Input aria-label="Example dialog field" placeholder="Test focus and keyboard navigation" /><Button variant="secondary" onClick={() => setOpen(false)}>Close example</Button></${name}></>`,
          {
            imports: [
              stateImport,
              buttonImport,
              'import Icon from "components/Icon/Icon";',
              'import Input from "components/Input/Input";',
            ],
            setup: [`const [open, setOpen] = useState(${v.open});`],
          },
        ),
      };
    },
  };
}

export const overlayEntries: readonly LabEntry[] = [
  dialogEntry("Dialog"),
  dialogEntry("AlertDialog"),
  dialogEntry("Modal"),
  ...popoverEntries,
  {
    name: "ExpandableCard",
    controls: [
      choice("layout", ["inline", "stacked"]),
      choice("density", ["default", "compact"]),
      choice("tone", ["panel", "raised", "subtle", "plain"]),
      choice("state", ["default", "selected", "success"]),
      choice("bodyTone", ["inherit", "subtle"]),
      textControl("accentColor", ""),
      choice("textTone", ["primary", "neutral", "muted"]),
      choice("animation", revealAnimations),
      flag("expanded"),
      flag("disabled"),
      textControl("title", "Disclosure card"),
      textControl("content", "Content owns its own spacing."),
    ],
    /** Builds a permanently flush disclosure in all selection states. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        layout: enumValue<"inline" | "stacked">(v, "layout"),
        density: enumValue<"default" | "compact">(v, "density"),
        tone: enumValue<"panel" | "raised" | "subtle" | "plain">(v, "tone"),
        state: enumValue<"default" | "selected" | "success">(v, "state"),
        bodyTone: enumValue<"inherit" | "subtle">(v, "bodyTone"),
        accentColor: String(v.accentColor) || undefined,
        textTone: enumValue<"primary" | "neutral" | "muted">(v, "textTone"),
        animation: enumValue<"default" | "expand" | "fade" | "none">(v, "animation"),
        disabled: Boolean(v.disabled),
        title: String(v.title),
      };
      return {
        preview: (
          <ExpandableCard
            {...props}
            expanded={Boolean(v.expanded)}
            onExpandedChange={
              /** Mirrors disclosure expansion in editor state. Inputs: expanded. Returns: void. */ (
                next,
              ) => change("expanded", next)
            }
          >
            <div>{String(v.content)}</div>
          </ExpandableCard>
        ),
        code: exampleCode(
          "ExpandableCard",
          "components/ExpandableCard/ExpandableCard",
          `<ExpandableCard ${propCode(props)} expanded={expanded} onExpandedChange={setExpanded}><div>{${JSON.stringify(v.content)}}</div></ExpandableCard>`,
          {
            imports: [stateImport],
            setup: [`const [expanded, setExpanded] = useState(${v.expanded});`],
          },
        ),
      };
    },
  },
  {
    name: "SidePane",
    controls: [
      flag("open", true),
      choice("mode", ["inline", "overlay"]),
      choice("size", ["default", "wide"]),
      choice("variant", ["framed", "edge"]),
      choice("animation", surfaceAnimations),
      flag("closeOnEscape", true),
      textControl("title", "Work queue"),
    ],
    /** Builds the same pane primitive used by queue features with controlled opening. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        mode: enumValue<"inline" | "overlay">(v, "mode"),
        size: enumValue<"default" | "wide">(v, "size"),
        variant: enumValue<"framed" | "edge">(v, "variant"),
        animation: enumValue<"default" | "fade" | "slide" | "none">(v, "animation"),
        closeOnEscape: Boolean(v.closeOnEscape),
        title: String(v.title),
      };
      return {
        preview: (
          <>
            <Button
              onClick={
                /** Opens only this pane preview. Returns: void. */ () => change("open", true)
              }
            >
              Open pane
            </Button>
            <SidePane
              {...props}
              open={Boolean(v.open)}
              onClose={
                /** Closes this pane and restores focus through the shared primitive. Returns: void. */ () =>
                  change("open", false)
              }
            >
              <Input aria-label="Pane input" placeholder="Test pane keyboard navigation" />
            </SidePane>
          </>
        ),
        code: exampleCode(
          "SidePane",
          "components/SidePane/SidePane",
          `<><Button onClick={() => setOpen(true)}>Open pane</Button><SidePane ${propCode(props)} open={open} onClose={() => setOpen(false)}><Input aria-label="Pane input" placeholder="Test pane keyboard navigation" /></SidePane></>`,
          {
            imports: [stateImport, buttonImport, 'import Input from "components/Input/Input";'],
            setup: [`const [open, setOpen] = useState(${v.open});`],
          },
        ),
      };
    },
  },
  {
    name: "Snackbar",
    controls: [
      choice("tone", ["neutral", "info", "success", "warning", "error"]),
      choice(
        "placement",
        ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"],
        "bottom-center",
      ),
      choice("size", ["default", "compact"]),
      choice("width", ["content", "wide"]),
      choice("animation", ["fade", "expand", "none"]),
      flag("open", true),
      flag("inline", true),
      flag("dismissible", true),
      flag("action", true),
      numberControl("duration", 0, 0, 30000),
      textControl("message", "Your changes have been saved."),
    ],
    /** Builds a theme-aware notification with paused timers and optional action. Inputs: values, updater and logger. Returns: preview and code. */
    build: ({ values: v, change, log }) => {
      const props = {
        tone: enumValue<"neutral" | "info" | "success" | "warning" | "error">(v, "tone"),
        placement: enumValue<
          "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"
        >(v, "placement"),
        size: enumValue<"default" | "compact">(v, "size"),
        width: enumValue<"content" | "wide">(v, "width"),
        animation: enumValue<"fade" | "expand" | "none">(v, "animation"),
        inline: Boolean(v.inline),
        dismissible: Boolean(v.dismissible),
        duration: Number(v.duration),
      };
      return {
        preview: (
          <>
            <Button
              onClick={
                /** Reopens the current configured notification. Returns: void. */ () =>
                  change("open", true)
              }
            >
              Show snackbar
            </Button>
            <Snackbar
              {...props}
              open={Boolean(v.open)}
              onOpenChange={
                /** Logs dismissal and updates controlled visibility. Inputs: next open state and reason. Returns: void. */ (
                  next,
                  reason,
                ) => {
                  change("open", next);
                  log(`Snackbar ${reason}`);
                }
              }
              action={
                v.action
                  ? {
                      label: "Undo",
                      /** Demonstrates an action without hiding feedback implicitly. Returns: void. */ onClick:
                        () => log("Undo"),
                    }
                  : undefined
              }
            >
              {String(v.message)}
            </Snackbar>
          </>
        ),
        code: exampleCode(
          "Snackbar",
          "components/Snackbar/Snackbar",
          `<><Button onClick={() => setOpen(true)}>Show snackbar</Button><Snackbar ${propCode(props)} open={open} onOpenChange={setOpen}${v.action ? ' action={{ label: "Undo", onClick: () => console.info("Undo") }}' : ""}>{${JSON.stringify(v.message)}}</Snackbar></>`,
          {
            imports: [stateImport, buttonImport],
            setup: [`const [open, setOpen] = useState(${v.open});`],
          },
        ),
      };
    },
  },
];
