import Checkbox from "components/Checkbox/Checkbox";
import ColorInput from "components/ColorInput/ColorInput";
import Field from "components/Field/Field";
import FileInput from "components/FileInput/FileInput";
import Icon from "components/Icon/Icon";
import WorkspaceIcon from "components/Icon/WorkspaceIcon";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import TextArea from "components/TextArea/TextArea";
import type { ControlSize, Placement } from "components/shared/types";
import {
  choice,
  enumValue,
  exampleCode,
  feedbackAnimations,
  flag,
  numberControl,
  placements,
  propCode,
  revealAnimations,
  selectOptions,
  sizes,
  textControl,
} from "playground/components/lab-helpers";
import type { LabEntry } from "playground/components/lab.d";

const stateImport = 'import { useState } from "react";';
const feedback = choice("animation", feedbackAnimations);

/** Creates single and multiple selection editors using one configuration and code-generation path.
 * @param mode Default selection mode; consumers may switch the Select entry to test either mode.
 * @returns An entry covering mode, search, placements, control sizes, width, bounded scrolling, disabled state and removable chips.
 */
function selectEntry(mode: "single" | "multiple"): LabEntry {
  return {
    name: mode === "single" ? "Select" : "MultiSelect",
    controls: [
      choice("mode", ["single", "multiple"], mode),
      flag("searchable"),
      choice("optionTypography", ["normal", "bold", "italic"]),
      choice("placement", placements),
      choice("size", sizes, "default"),
      choice("width", ["content", "fill"]),
      choice("animation", revealAnimations),
      flag("disabled"),
      flag("required"),
      numberControl("maxDropdownHeight", 300, 32, 480),
      textControl("placeholder", "Choose options"),
      textControl("selection", mode === "single" ? "frontend" : "frontend,backend"),
    ],
    /** Uses normalized public props for both the controlled preview and the complete consumer example. Inputs: values, change callback and logger. Returns: preview and code. */
    build: ({ values: v, change, log }) => {
      const props = {
        optionTypography: enumValue<"normal" | "bold" | "italic">(v, "optionTypography"),
        searchable: Boolean(v.searchable),
        placement: enumValue<Placement>(v, "placement"),
        size: enumValue<ControlSize>(v, "size"),
        width: enumValue<"content" | "fill">(v, "width"),
        animation: enumValue<"default" | "expand" | "fade" | "none">(v, "animation"),
        disabled: Boolean(v.disabled),
        required: Boolean(v.required),
        maxDropdownHeight: Number(v.maxDropdownHeight),
        placeholder: String(v.placeholder),
        "aria-label": "Configured selection",
      };
      const selected = String(v.selection)
        .split(",")
        .map(
          /** Trims a consumer-edited selection key. Inputs: key text. Returns: clean key. */ (
            item,
          ) => item.trim(),
        )
        .filter(Boolean);
      const isMultiple = v.mode === "multiple";
      const value = isMultiple ? selected : (selected[0] ?? null);
      const setup = [
        `const options = ${JSON.stringify(selectOptions, null, 2)};`,
        `const [value, setValue] = useState<${isMultiple ? "readonly string[]" : "string | null"}>(${JSON.stringify(value)});`,
      ];
      const preview = isMultiple ? (
        <Select<string>
          {...props}
          mode="multiple"
          options={selectOptions}
          value={selected}
          onValueChange={
            /** Preserves chip removal and option selection in the configurator and logs the result. Inputs: selected keys. Returns: void. */ (
              next,
            ) => {
              change("selection", next.join(","));
              log(`Selected ${next.join(", ")}`);
            }
          }
        />
      ) : (
        <Select<string>
          {...props}
          options={selectOptions}
          value={selected[0] ?? null}
          onValueChange={
            /** Updates the single selected key in the configurator. Inputs: selected key. Returns: void. */ (
              next,
            ) => {
              change("selection", next ?? "");
              log(`Selected ${next ?? "none"}`);
            }
          }
        />
      );
      return {
        preview,
        code: exampleCode(
          "Select",
          "components/Select/Select",
          `<Select<string> ${propCode(props)} mode=${JSON.stringify(v.mode)} options={options} value={value} onValueChange={setValue} />`,
          { imports: [stateImport], setup },
        ),
      };
    },
  };
}

export const fieldEntries: readonly LabEntry[] = [
  selectEntry("single"),
  selectEntry("multiple"),
  {
    name: "Input",
    controls: [
      choice("size", sizes, "default"),
      choice("type", ["text", "search", "email", "password"]),
      textControl("value", "Editable value"),
      textControl("placeholder", "Type here"),
      flag("disabled"),
      flag("readOnly"),
      flag("allowClear", true),
      flag("prefix"),
      choice("focusRing", ["outside", "inside"]),
      feedback,
    ],
    /** Builds a controlled input, including clear and prefix slots, from matching preview/code props. Inputs: values and draft updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        size: enumValue<ControlSize>(v, "size"),
        type: String(v.type),
        placeholder: String(v.placeholder),
        disabled: Boolean(v.disabled),
        readOnly: Boolean(v.readOnly),
        allowClear: Boolean(v.allowClear),
        focusRing: enumValue<"outside" | "inside">(v, "focusRing"),
        "aria-label": "Configured input",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <Input
            {...props}
            value={String(v.value)}
            prefix={v.prefix ? <Icon name="search" /> : undefined}
            onChange={
              /** Captures the native value before updating controlled editor state. Inputs: change event. Returns: void. */ (
                event,
              ) => change("value", event.currentTarget.value)
            }
            onClear={
              /** Clears the controlled value through the same editor. Returns: void. */ () =>
                change("value", "")
            }
          />
        ),
        code: exampleCode(
          "Input",
          "components/Input/Input",
          `<Input ${propCode(props)}${v.prefix ? ' prefix={<Icon name="search" />}' : ""} value={value} onChange={(event) => setValue(event.currentTarget.value)} onClear={() => setValue("")} />`,
          {
            imports: [
              stateImport,
              ...(v.prefix ? ['import Icon from "components/Icon/Icon";'] : []),
            ],
            setup: [`const [value, setValue] = useState(${JSON.stringify(v.value)});`],
          },
        ),
      };
    },
  },
  {
    name: "TextArea",
    controls: [
      choice("size", sizes, "default"),
      textControl("value", "Multiline consumer content"),
      numberControl("rows", 4, 2, 10),
      flag("disabled"),
      flag("readOnly"),
      feedback,
    ],
    /** Builds a native controlled multiline field with matching state code. Inputs: values and draft updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        size: enumValue<ControlSize>(v, "size"),
        rows: Number(v.rows),
        disabled: Boolean(v.disabled),
        readOnly: Boolean(v.readOnly),
        "aria-label": "Configured description",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <TextArea
            {...props}
            value={String(v.value)}
            onChange={
              /** Captures native text before changing the controlled draft. Inputs: event. Returns: void. */ (
                event,
              ) => change("value", event.currentTarget.value)
            }
          />
        ),
        code: exampleCode(
          "TextArea",
          "components/TextArea/TextArea",
          `<TextArea ${propCode(props)} value={value} onChange={(event) => setValue(event.currentTarget.value)} />`,
          {
            imports: [stateImport],
            setup: [`const [value, setValue] = useState(${JSON.stringify(v.value)});`],
          },
        ),
      };
    },
  },
  {
    name: "Checkbox",
    controls: [
      textControl("label", "Include hidden files"),
      flag("checked", true),
      flag("indeterminate"),
      flag("disabled"),
      feedback,
    ],
    /** Builds a keyboard-operable controlled checkbox with optional indeterminate state. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        label: String(v.label),
        disabled: Boolean(v.disabled),
        indeterminate: Boolean(v.indeterminate),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <Checkbox
            {...props}
            checked={Boolean(v.checked)}
            onChange={
              /** Copies native checked state into the configurator. Inputs: event. Returns: void. */ (
                event,
              ) => change("checked", event.currentTarget.checked)
            }
          />
        ),
        code: exampleCode(
          "Checkbox",
          "components/Checkbox/Checkbox",
          `<Checkbox ${propCode(props)} checked={checked} onChange={(event) => setChecked(event.currentTarget.checked)} />`,
          {
            imports: [stateImport],
            setup: [`const [checked, setChecked] = useState(${v.checked});`],
          },
        ),
      };
    },
  },
  {
    name: "ColorInput",
    controls: [
      textControl("value", "#88c0d0"),
      choice("size", sizes, "default"),
      flag("block"),
      flag("disabled"),
      feedback,
    ],
    /** Builds a controlled native color picker. Inputs: values and updater. Returns: preview and code. */
    build: ({ values: v, change }) => {
      const props = {
        size: enumValue<ControlSize>(v, "size"),
        disabled: Boolean(v.disabled),
        block: Boolean(v.block),
        "aria-label": "Configured color",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <ColorInput
            {...props}
            value={String(v.value)}
            onChange={
              /** Captures native picker output. Inputs: event. Returns: void. */ (event) =>
                change("value", event.currentTarget.value)
            }
          />
        ),
        code: exampleCode(
          "ColorInput",
          "components/ColorInput/ColorInput",
          `<ColorInput ${propCode(props)} value={value} onChange={(event) => setValue(event.currentTarget.value)} />`,
          {
            imports: [stateImport],
            setup: [`const [value, setValue] = useState(${JSON.stringify(v.value)});`],
          },
        ),
      };
    },
  },
  {
    name: "FileInput",
    controls: [
      textControl("label", "Choose files"),
      textControl("accept", ".json,.md"),
      flag("multiple"),
      flag("disabled"),
      feedback,
    ],
    /** Builds a native file chooser that only logs a fixture selection and never imports application data. Inputs: values and logger. Returns: preview and code. */
    build: ({ values: v, log }) => {
      const props = {
        label: String(v.label),
        accept: String(v.accept),
        multiple: Boolean(v.multiple),
        disabled: Boolean(v.disabled),
        "aria-label": "Configured files",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <FileInput
            {...props}
            onFilesChange={
              /** Logs only the number of fixture files chosen. Inputs: files. Returns: void. */ (
                files,
              ) => log(`Selected ${files?.length ?? 0} files`)
            }
          />
        ),
        code: exampleCode(
          "FileInput",
          "components/FileInput/FileInput",
          `<FileInput ${propCode(props)} onFilesChange={(files) => console.info(files?.length ?? 0)} />`,
        ),
      };
    },
  },
  {
    name: "Field",
    controls: [
      textControl("label", "Node name"),
      textControl("description", "A short readable name"),
      textControl("error", ""),
      flag("required"),
      choice("variant", ["default", "compact", "caption"]),
      choice("labelBehavior", ["focus", "caption"]),
      choice("descriptionPlacement", ["before", "after"]),
      feedback,
    ],
    /** Builds the shared label/description/error contract around a native field. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        label: String(v.label),
        description: String(v.description),
        error: String(v.error) || undefined,
        required: Boolean(v.required),
        variant: enumValue<"default" | "compact" | "caption">(v, "variant"),
        labelBehavior: enumValue<"focus" | "caption">(v, "labelBehavior"),
        descriptionPlacement: enumValue<"before" | "after">(v, "descriptionPlacement"),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: (
          <Field {...props}>
            {
              /** Applies all accessibility bindings to the native control. Inputs: field context. Returns: input. */ ({
                controlProps,
              }) => <Input {...controlProps} defaultValue="example.ts" />
            }
          </Field>
        ),
        code: exampleCode(
          "Field",
          "components/Field/Field",
          `<Field ${propCode(props)}>{({ controlProps }) => <Input {...controlProps} defaultValue="example.ts" />}</Field>`,
          { imports: ['import Input from "components/Input/Input";'] },
        ),
      };
    },
  },
  {
    name: "WorkspaceIcon",
    controls: [
      choice("theme", ["lucide", "material", "outline", "compact", "brackets"]),
      choice("type", ["file", "folder"]),
      textControl("name", "Button.tsx"),
      flag("expanded"),
      numberControl("size", 18, 12, 40),
      feedback,
    ],
    /** Builds an isolated filename/preset icon example without reading workspace preferences. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        theme: String(v.theme),
        node: { name: String(v.name), type: enumValue<"file" | "folder">(v, "type") },
        expanded: Boolean(v.expanded),
        size: Number(v.size),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <WorkspaceIcon {...props} />,
        code: exampleCode(
          "WorkspaceIcon",
          "components/Icon/WorkspaceIcon",
          `<WorkspaceIcon ${propCode(props)} />`,
        ),
      };
    },
  },
];
