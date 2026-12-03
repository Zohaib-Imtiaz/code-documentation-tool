import Button from "components/Button/Button";
import Dropdown from "components/Dropdown/Dropdown";
import DropdownTrigger from "components/Dropdown/DropdownTrigger";
import MenuButton from "components/MenuButton/MenuButton";
import Popover from "components/Popover/Popover";
import type { ControlSize, Placement } from "components/shared/types";
import {
  buttonVariants,
  choice,
  enumValue,
  exampleCode,
  flag,
  placements,
  propCode,
  revealAnimations,
  sizes,
  textControl,
} from "playground/components/lab-helpers";
import type { LabEntry } from "playground/components/lab.d";
const stateImport = 'import { useState } from "react";';
const buttonImport = 'import Button from "components/Button/Button";';
export const popoverEntries: readonly LabEntry[] = [
  {
    name: "Dropdown",
    controls: [
      choice("placement", placements),
      choice("animation", revealAnimations),
      choice("size", ["default", "wide"]),
      choice("padding", ["default", "comfortable"]),
      choice("overflow", ["auto", "visible"]),
      flag("open"),
      textControl("content", "Dropdown content"),
    ],
    /** Builds the panel with a reusable motion-free trigger and controlled visibility. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        placement: enumValue<Placement>(v, "placement"),
        animation: enumValue<"default" | "expand" | "fade" | "none">(v, "animation"),
        size: enumValue<"default" | "wide">(v, "size"),
        padding: enumValue<"default" | "comfortable">(v, "padding"),
        overflow: enumValue<"auto" | "visible">(v, "overflow"),
        label: "Configured dropdown",
      };
      return {
        preview: (
          <Dropdown
            {...props}
            open={Boolean(v.open)}
            onOpenChange={
              /** Synchronizes dismissed or toggled preview visibility. Inputs: open state. Returns: void. */ (
                next,
              ) => change("open", next)
            }
            trigger={
              /** Uses the same trigger contract as production menus. Inputs: open and toggle. Returns: trigger button. */ ({
                open,
                toggle,
              }) => (
                <DropdownTrigger open={open} onClick={toggle}>
                  Open dropdown
                </DropdownTrigger>
              )
            }
          >
            {String(v.content)}
          </Dropdown>
        ),
        code: exampleCode(
          "Dropdown",
          "components/Dropdown/Dropdown",
          `<Dropdown ${propCode(props)} open={open} onOpenChange={setOpen} trigger={({ open, toggle }) => <DropdownTrigger open={open} onClick={toggle}>Open dropdown</DropdownTrigger>}>{${JSON.stringify(v.content)}}</Dropdown>`,
          {
            imports: [
              stateImport,
              'import DropdownTrigger from "components/Dropdown/DropdownTrigger";',
            ],
            setup: [`const [open, setOpen] = useState(${v.open});`],
          },
        ),
      };
    },
  },
  {
    name: "Popover",
    controls: [
      choice("placement", placements),
      choice("animation", revealAnimations),
      choice("size", ["default", "wide"]),
      choice("padding", ["default", "comfortable"]),
      flag("open"),
      textControl("content", "Popover content"),
    ],
    /** Builds an anchored controlled popover without a portal or preview clipping hacks. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        placement: enumValue<Placement>(v, "placement"),
        animation: enumValue<"default" | "expand" | "fade" | "none">(v, "animation"),
        size: enumValue<"default" | "wide">(v, "size"),
        padding: enumValue<"default" | "comfortable">(v, "padding"),
        label: "Configured popover",
      };
      return {
        preview: (
          <Popover
            {...props}
            open={Boolean(v.open)}
            onOpenChange={
              /** Synchronizes outside or keyboard dismissal. Inputs: next open state. Returns: void. */ (
                next,
              ) => change("open", next)
            }
            trigger={
              <Button
                animation="none"
                aria-expanded={Boolean(v.open)}
                onClick={
                  /** Toggles only this anchored popup. Returns: void. */ () =>
                    change("open", !v.open)
                }
              >
                Toggle popover
              </Button>
            }
          >
            {String(v.content)}
          </Popover>
        ),
        code: exampleCode(
          "Popover",
          "components/Popover/Popover",
          `<Popover ${propCode(props)} open={open} onOpenChange={setOpen} trigger={<Button animation="none" aria-expanded={open} onClick={() => setOpen(!open)}>Toggle popover</Button>}>{${JSON.stringify(v.content)}}</Popover>`,
          {
            imports: [stateImport, buttonImport],
            setup: [`const [open, setOpen] = useState(${v.open});`],
          },
        ),
      };
    },
  },
  {
    name: "MenuButton",
    controls: [
      choice("variant", buttonVariants, "default"),
      choice("size", sizes, "default"),
      choice("placement", placements),
      choice("animation", revealAnimations),
      flag("disabled"),
      textControl("label", "Workspace actions"),
    ],
    /** Builds a command menu that exercises enabled, disabled and danger items. Inputs: values and logger. Returns: preview and code. */
    build: ({ values: v, log }) => {
      const props = {
        variant: enumValue<
          "primary" | "secondary" | "default" | "text" | "danger" | "warning" | "success"
        >(v, "variant"),
        size: enumValue<ControlSize>(v, "size"),
        placement: enumValue<Placement>(v, "placement"),
        animation: enumValue<"default" | "expand" | "fade" | "none">(v, "animation"),
        disabled: Boolean(v.disabled),
        label: String(v.label),
      };
      const items = [
        {
          id: "connect",
          label: "Connect workspace",
          /** Logs a preview command without accessing disk. Returns: void. */ onSelect: () =>
            log("Connect workspace"),
        },
        {
          id: "disabled",
          label: "Unavailable action",
          disabled: true,
          /** Provides an unreachable disabled fixture callback. Returns: void. */ onSelect: () =>
            log("Disabled"),
        },
        {
          id: "delete",
          label: "Delete item",
          danger: true,
          /** Logs a fixture deletion without changing application data. Returns: void. */ onSelect:
            () => log("Delete item"),
        },
      ];
      return {
        preview: <MenuButton {...props} items={items} />,
        code: exampleCode(
          "MenuButton",
          "components/MenuButton/MenuButton",
          `<MenuButton ${propCode(props)} items={items} />`,
          {
            setup: [
              'const items = [{ id: "connect", label: "Connect workspace", onSelect: () => console.info("Connect workspace") }, { id: "disabled", label: "Unavailable action", disabled: true, onSelect: () => {} }, { id: "delete", label: "Delete item", danger: true, onSelect: () => console.info("Delete item") }];',
            ],
          },
        ),
      };
    },
  },
  {
    name: "DropdownTrigger",
    controls: [
      choice("variant", buttonVariants, "default"),
      choice("size", sizes, "default"),
      choice("animation", ["none", "feedback"]),
      flag("open"),
      flag("disabled"),
      textControl("label", "Dropdown trigger"),
    ],
    /** Builds the shared trigger as a controlled disclosure button. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        variant: enumValue<
          "primary" | "secondary" | "default" | "text" | "danger" | "warning" | "success"
        >(v, "variant"),
        size: enumValue<ControlSize>(v, "size"),
        animation: enumValue<"none" | "feedback">(v, "animation"),
        disabled: Boolean(v.disabled),
      };
      return {
        preview: (
          <DropdownTrigger
            {...props}
            open={Boolean(v.open)}
            onClick={
              /** Toggles only the trigger's visual expanded state. Returns: void. */ () =>
                change("open", !v.open)
            }
          >
            {String(v.label)}
          </DropdownTrigger>
        ),
        code: exampleCode(
          "DropdownTrigger",
          "components/Dropdown/DropdownTrigger",
          `<DropdownTrigger ${propCode(props)} open={open} onClick={() => setOpen(!open)}>{${JSON.stringify(v.label)}}</DropdownTrigger>`,
          { imports: [stateImport], setup: [`const [open, setOpen] = useState(${v.open});`] },
        ),
      };
    },
  },
];
