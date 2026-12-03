import type { ExampleOptions, LabControl, LabValues } from "playground/components/lab.d";

export const placements = [
  "bottom-left",
  "bottom-center",
  "bottom-right",
  "top-left",
  "top-center",
  "top-right",
  "left-center",
  "right-center",
] as const;
export const sizes = ["compact", "default", "comfortable"] as const;
export const revealAnimations = ["default", "expand", "fade", "none"] as const;
export const feedbackAnimations = ["default", "feedback", "none"] as const;
export const buttonVariants = [
  "primary",
  "secondary",
  "default",
  "text",
  "danger",
  "warning",
  "success",
] as const;
export const selectOptions = [
  { value: "frontend", label: "Frontend", color: "#88c0d0" },
  { value: "backend", label: "Backend", color: "#a3be8c" },
  { value: "docs", label: "Documentation", color: "#b48ead" },
  { value: "disabled", label: "Unavailable", disabled: true },
  ...Array.from(
    { length: 12 },
    /** Creates enough valid options to exercise natural list sizing and scrolling. Inputs: unused value and index. Returns: a labelled option. */ (
      _,
      index,
    ) => ({ value: `item-${index}`, label: `Additional option ${index + 1}` }),
  ),
];

/** Declares a choice editor with a component's actual public values. Inputs: prop key, allowed values, default value and display label. Returns: a control definition. */
export function choice(
  key: string,
  choices: readonly string[],
  initial = choices[0],
  label = key,
): LabControl {
  return { key, label, kind: "choice", choices, initial };
}
/** Declares a checkbox editor. Inputs: prop key and initial value. Returns: a boolean control definition. */
export function flag(key: string, initial = false): LabControl {
  return { key, label: key, kind: "boolean", initial };
}
/** Declares a text editor. Inputs: prop key and initial value. Returns: a text control definition. */
export function textControl(key: string, initial: string): LabControl {
  return { key, label: key, kind: "text", initial };
}
/** Declares a bounded numeric editor. Inputs: prop key, default and bounds. Returns: a numeric control definition. */
export function numberControl(key: string, initial: number, min: number, max: number): LabControl {
  return { key, label: key, kind: "number", initial, min, max };
}
/** Reads an enum already validated against the entry's control schema. Inputs: values and key. Returns: the typed component prop. */
export function enumValue<T extends string>(values: LabValues, key: string): T {
  return values[key] as T;
}

/** Validates controlled editor values and restores defaults for unsupported or out-of-range data.
 * @param controls The selected component's schema; unknown keys are discarded.
 * @param candidate Draft editor values.
 * @returns A fresh normalized record; numeric bounds and valid enum values are enforced.
 */
export function normalizeValues(
  controls: readonly LabControl[],
  candidate: LabValues = {},
): LabValues {
  return Object.fromEntries(
    controls.map(
      /** Normalizes one schema entry while preserving valid zero and false values. Inputs: control definition. Returns: prop/value pair. */ (
        control,
      ) => {
        const value = candidate[control.key];
        const numeric =
          typeof value === "number"
            ? value
            : typeof value === "string" && value.trim()
              ? Number(value)
              : NaN;
        const valid =
          control.kind === "choice"
            ? typeof value === "string" && control.choices.includes(value)
            : control.kind === "boolean"
              ? typeof value === "boolean"
              : control.kind === "number"
                ? Number.isFinite(numeric) && numeric >= control.min && numeric <= control.max
                : typeof value === "string";
        return [
          control.key,
          valid ? (control.kind === "number" ? numeric : value) : control.initial,
        ];
      },
    ),
  );
}

/** Serializes scalar props as safe JSX expressions; user strings are JSON-escaped rather than interpolated into markup.
 * @param props Exact scalar component props used by the live preview.
 * @returns Copyable JSX attributes; undefined props are omitted.
 */
export function propCode(props: object): string {
  return Object.entries(props)
    .filter(
      /** Omits absent optional props. Inputs: key/value pair. Returns: whether the prop is present. */ ([
        ,
        value,
      ]) => value !== undefined,
    )
    .map(
      /** Formats one scalar prop without turning user text into executable source. Inputs: key/value pair. Returns: JSX attribute. */ ([
        key,
        value,
      ]) => `${key}={${JSON.stringify(value)}}`,
    )
    .join(" ");
}

/** Builds a complete consumer example with imports, controlled state where required, and a default exported component.
 * @param component Component export name.
 * @param module Import path under the project's configured absolute aliases.
 * @param jsx Preview-equivalent component markup.
 * @param options Additional imports, state declarations and optional surrounding markup.
 * @returns TypeScript JSX ready to copy into a consumer file in this project.
 */
export function exampleCode(
  component: string,
  module: string,
  jsx: string,
  options: ExampleOptions = {},
): string {
  const imports = [
    `import ${component} from ${JSON.stringify(module)};`,
    ...(options.imports ?? []),
  ];
  return `${imports.join("\n")}\n\nexport default function Example() {\n${(options.setup ?? []).map(/** Indents a consumer's setup statement. Inputs: source line. Returns: formatted line. */ (line) => `  ${line}`).join("\n")}\n  return (\n    ${options.before ?? ""}${jsx}${options.after ?? ""}\n  );\n}\n`;
}
