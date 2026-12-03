import type { ButtonAnimation } from "animations/motion.d";
import Avatar from "components/Avatar/Avatar";
import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import type { ButtonVariant } from "components/Button/Button.d";
import Card from "components/Card/Card";
import EmptyState from "components/EmptyState/EmptyState";
import Icon from "components/Icon/Icon";
import Preview from "components/Preview/Preview";
import Progress from "components/Progress/Progress";
import Statistic from "components/Statistic/Statistic";
import StatusMessage from "components/StatusMessage/StatusMessage";
import {
  buttonVariants,
  choice,
  enumValue,
  exampleCode,
  feedbackAnimations,
  flag,
  numberControl,
  propCode,
  sizes,
  textControl,
} from "playground/components/lab-helpers";
import type { LabEntry } from "playground/components/lab.d";

const feedback = choice("animation", feedbackAnimations);
export const foundationEntries: readonly LabEntry[] = [
  {
    name: "Button",
    controls: [
      choice("variant", buttonVariants),
      choice("size", sizes, "default"),
      choice("animation", ["default", "press", "scale", "feedback", "none"]),
      textControl("label", "Save changes"),
      flag("loading"),
      flag("disabled"),
      flag("iconOnly"),
      flag("startIcon", true),
      flag("endIcon"),
      flag("block"),
      choice("shape", ["default", "round"]),
    ],
    /** Creates matching live button props and a complete icon-slot consumer example. Inputs: values and action logger. Returns: preview and code. */
    build: ({ values: v, log }) => {
      const props = {
        variant: enumValue<ButtonVariant>(v, "variant"),
        size: enumValue<"compact" | "default" | "comfortable">(v, "size"),
        animation: enumValue<ButtonAnimation>(v, "animation"),
        loading: Boolean(v.loading),
        disabled: Boolean(v.disabled),
        block: Boolean(v.block),
        shape: enumValue<"default" | "round">(v, "shape"),
      };
      const label = String(v.label),
        icons = v.iconOnly || v.startIcon || v.endIcon;
      const startIcon = v.iconOnly || v.startIcon ? <Icon name="save" /> : undefined,
        endIcon = v.endIcon ? <Icon name="chevron-right" /> : undefined;
      const slots = `${startIcon ? ' startIcon={<Icon name="save" />}' : ""}${endIcon ? ' endIcon={<Icon name="chevron-right" />}' : ""}`;
      const preview = v.iconOnly ? (
        <Button
          {...props}
          iconOnly
          aria-label={label}
          startIcon={startIcon}
          endIcon={endIcon}
          onClick={/** Logs a preview-only button activation. Returns: void. */ () => log(label)}
        />
      ) : (
        <Button
          {...props}
          startIcon={startIcon}
          endIcon={endIcon}
          onClick={/** Logs a preview-only button activation. Returns: void. */ () => log(label)}
        >
          {label}
        </Button>
      );
      const jsx = v.iconOnly
        ? `<Button ${propCode({ ...props, iconOnly: true, "aria-label": label })}${slots} />`
        : `<Button ${propCode(props)}${slots}>{${JSON.stringify(label)}}</Button>`;
      return {
        preview,
        code: exampleCode("Button", "components/Button/Button", jsx, {
          imports: icons ? ['import Icon from "components/Icon/Icon";'] : [],
        }),
      };
    },
  },
  {
    name: "Badge",
    controls: [
      choice("tone", ["neutral", "primary", "success", "warning", "danger", "muted"]),
      choice("size", ["compact", "default"], "default"),
      textControl("label", "Frontend"),
      textControl("color", ""),
      flag("truncate"),
      feedback,
    ],
    /** Builds a badge with matching semantic or custom-color props. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        tone: enumValue<"neutral" | "primary" | "success" | "warning" | "danger" | "muted">(
          v,
          "tone",
        ),
        size: enumValue<"compact" | "default">(v, "size"),
        color: String(v.color) || undefined,
        truncate: Boolean(v.truncate),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <Badge {...props}>{String(v.label)}</Badge>,
        code: exampleCode(
          "Badge",
          "components/Badge/Badge",
          `<Badge ${propCode(props)}>{${JSON.stringify(v.label)}}</Badge>`,
        ),
      };
    },
  },
  {
    name: "Card",
    controls: [
      choice("tone", ["panel", "raised", "subtle", "plain"]),
      choice("padding", ["none", "compact", "default"], "default"),
      choice("state", ["default", "selected", "success"]),
      textControl("accentColor", ""),
      choice("animation", ["default", "fade", "slide", "none"]),
      textControl("content", "Consumer-owned card content"),
    ],
    /** Builds a presentational card without adding feature-owned appearance overrides. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        tone: enumValue<"panel" | "raised" | "subtle" | "plain">(v, "tone"),
        padding: enumValue<"none" | "compact" | "default">(v, "padding"),
        state: enumValue<"default" | "selected" | "success">(v, "state"),
        accentColor: String(v.accentColor) || undefined,
        animation: enumValue<"default" | "fade" | "slide" | "none">(v, "animation"),
      };
      return {
        preview: <Card {...props}>{String(v.content)}</Card>,
        code: exampleCode(
          "Card",
          "components/Card/Card",
          `<Card ${propCode(props)}>{${JSON.stringify(v.content)}}</Card>`,
        ),
      };
    },
  },
  {
    name: "Avatar",
    controls: [
      textControl("name", "Ada Lovelace"),
      textControl("src", ""),
      choice("size", ["small", "default", "large"], "default"),
      flag("decorative"),
      feedback,
    ],
    /** Builds avatar fallback and image examples from the same public props. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        name: String(v.name),
        src: String(v.src) || undefined,
        size: enumValue<"small" | "default" | "large">(v, "size"),
        decorative: Boolean(v.decorative),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <Avatar {...props} />,
        code: exampleCode("Avatar", "components/Avatar/Avatar", `<Avatar ${propCode(props)} />`),
      };
    },
  },
  {
    name: "Icon",
    controls: [
      choice("name", ["folder", "file", "save", "warning", "info", "refresh", "check", "x"]),
      numberControl("size", 24, 12, 64),
      numberControl("strokeWidth", 2, 1, 4),
      textControl("color", ""),
      feedback,
    ],
    /** Builds a named decorative SVG icon; interactive consumers provide an accessible action label. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        name: enumValue<
          "folder" | "file" | "save" | "warning" | "info" | "refresh" | "check" | "x"
        >(v, "name"),
        size: Number(v.size),
        strokeWidth: Number(v.strokeWidth),
        color: String(v.color) || undefined,
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <Icon {...props} />,
        code: exampleCode("Icon", "components/Icon/Icon", `<Icon ${propCode(props)} />`),
      };
    },
  },
  {
    name: "StatusMessage",
    controls: [
      choice("tone", ["info", "success", "warning", "error"]),
      choice("live", ["off", "polite", "assertive"]),
      textControl("title", "Workspace status"),
      textControl("message", "Your changes have been saved."),
      feedback,
    ],
    /** Builds semantic inline feedback with the configured announcement policy. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        tone: enumValue<"info" | "success" | "warning" | "error">(v, "tone"),
        live: enumValue<"off" | "polite" | "assertive">(v, "live"),
        title: String(v.title),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <StatusMessage {...props}>{String(v.message)}</StatusMessage>,
        code: exampleCode(
          "StatusMessage",
          "components/StatusMessage/StatusMessage",
          `<StatusMessage ${propCode(props)}>{${JSON.stringify(v.message)}}</StatusMessage>`,
        ),
      };
    },
  },
  {
    name: "EmptyState",
    controls: [
      textControl("title", "No nodes found"),
      textControl("description", "Choose a workspace to begin."),
      choice("size", ["default", "compact"]),
      flag("icon", true),
      feedback,
    ],
    /** Builds an actionable empty surface using the component's own size and icon slots. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        title: String(v.title),
        description: String(v.description),
        size: enumValue<"default" | "compact">(v, "size"),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <EmptyState {...props} icon={v.icon ? <Icon name="folder" /> : undefined} />,
        code: exampleCode(
          "EmptyState",
          "components/EmptyState/EmptyState",
          `<EmptyState ${propCode(props)}${v.icon ? ' icon={<Icon name="folder" />}' : ""} />`,
          { imports: v.icon ? ['import Icon from "components/Icon/Icon";'] : [] },
        ),
      };
    },
  },
  {
    name: "Statistic",
    controls: [
      numberControl("value", 42, 0, 10000),
      textControl("label", "Documented nodes"),
      choice("tone", ["neutral", "primary", "success", "warning", "danger"]),
      choice("size", ["compact", "default"], "default"),
      textControl("color", ""),
      feedback,
    ],
    /** Builds a statistic from the exact scalar props shown in consumer code. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        value: Number(v.value),
        label: String(v.label),
        tone: enumValue<"neutral" | "primary" | "success" | "warning" | "danger">(v, "tone"),
        size: enumValue<"compact" | "default">(v, "size"),
        color: String(v.color) || undefined,
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <Statistic {...props} />,
        code: exampleCode(
          "Statistic",
          "components/Statistic/Statistic",
          `<Statistic ${propCode(props)} />`,
        ),
      };
    },
  },
  {
    name: "Progress",
    controls: [
      numberControl("value", 62, 0, 100),
      flag("indeterminate"),
      choice("labelOverflow", ["wrap", "ellipsis"]),
      textControl("label", "Copy progress"),
      feedback,
    ],
    /** Builds measured or indeterminate progress without simulated runtime work. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        value: Number(v.value),
        indeterminate: Boolean(v.indeterminate),
        label: String(v.label),
        labelOverflow: enumValue<"wrap" | "ellipsis">(v, "labelOverflow"),
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      return {
        preview: <Progress {...props} />,
        code: exampleCode(
          "Progress",
          "components/Progress/Progress",
          `<Progress ${propCode(props)} />`,
        ),
      };
    },
  },
  {
    name: "Preview",
    controls: [
      choice("state", ["ready", "loading", "empty", "unsupported", "error"]),
      choice("variant", ["default", "file", "image"]),
      textControl("title", "File preview"),
      textControl("content", "Preview text"),
      feedback,
    ],
    /** Builds each file-preview state from shared props. Inputs: values. Returns: preview and code. */
    build: ({ values: v }) => {
      const props = {
        state: enumValue<"ready" | "loading" | "empty" | "unsupported" | "error">(v, "state"),
        variant: enumValue<"default" | "file" | "image">(v, "variant"),
        title: String(v.title),
        error: "Example file could not be read",
        animation: enumValue<"default" | "feedback" | "none">(v, "animation"),
      };
      const image =
        "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2764%27 height=%2764%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 rx=%278%27 fill=%27%2388c0d0%27/%3E%3Cpath d=%27M16 40l10-14 8 8 8-12 8 18Z%27 fill=%27%232e3440%27/%3E%3C/svg%3E";
      const content =
        v.variant === "image" ? <img src={image} alt="Preview sample" /> : String(v.content);
      const childCode =
        v.variant === "image"
          ? `<img src=${JSON.stringify(image)} alt="Preview sample" />`
          : `{${JSON.stringify(v.content)}}`;
      return {
        preview: <Preview {...props}>{content}</Preview>,
        code: exampleCode(
          "Preview",
          "components/Preview/Preview",
          `<Preview ${propCode(props)}>${childCode}</Preview>`,
        ),
      };
    },
  },
];
