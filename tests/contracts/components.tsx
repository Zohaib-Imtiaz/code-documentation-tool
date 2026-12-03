import TaskProgress from "components/TaskProgress/TaskProgress";
import Button, { type ButtonProps } from "components/Button/Button";
import type { ButtonVariant } from "components/Button/Button.d";
import Icon, { type IconProps } from "components/Icon/Icon";
import Field from "components/Field/Field";
import ColorInput from "components/ColorInput/ColorInput";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Dialog from "components/Dialog/Dialog";
import Select, { type SelectProps } from "components/Select/Select";
import Snackbar from "components/Snackbar/Snackbar";
import Progress from "components/Progress/Progress";
import Preview from "components/Preview/Preview";
import Card from "components/Card/Card";

const variants: readonly ButtonVariant[] = [
  "primary",
  "secondary",
  "default",
  "text",
  "danger",
  "warning",
  "success",
];
const iconButton: ButtonProps = {
  iconOnly: true,
  "aria-label": "Open settings",
  startIcon: <Icon name="x" />,
};
const meaningfulIcon: IconProps = {
  name: "settings",
  decorative: false,
  label: "Settings illustration",
};
const options = [{ value: "Frontend", label: "Frontend", color: "#22c55e" }];
const single: SelectProps<string> = {
  options,
  value: "Frontend",
  placement: "bottom-right",
  searchable: true,
  optionTypography: "bold",
};
const multiple: SelectProps<string> = {
  options,
  mode: "multiple",
  value: ["Frontend"],
  placement: "top-center",
  optionTypography: "italic",
};

export default function ConsumerContract(): React.ReactElement {
  return (
    <>
      {variants.map((variant) => (
        <Button key={variant} variant={variant} size="compact">
          Action
        </Button>
      ))}
      <Button {...iconButton} textTone="muted" shape="round" />
      <Icon {...meaningfulIcon} />
      <Field label="Color" variant="caption">
        {({ controlProps }) => <ColorInput {...controlProps} block />}
      </Field>
      <ExpandableCard title="Version" layout="stacked" state="selected" bodyTone="subtle">
        Details
      </ExpandableCard>
      <ExpandableCard
        title="Rule"
        density="compact"
        textTone="neutral"
        accentColor="var(--dv-success)"
      >
        Rule fields
      </ExpandableCard>
      <Card accentColor="var(--dv-warning)" style={{ minWidth: 0 }}>
        Colored disclosure surface
      </Card>
      <Progress label="A changing file path" labelOverflow="ellipsis" />
      <Preview variant="image" title="Image">
        <img src="sample.svg" alt="Sample" />
      </Preview>
      <Select {...single} label="Layer" />
      <Select {...multiple} label="Content tags" />
      <TaskProgress
        size="compact"
        task={{
          id: "consumer",
          title: "Task",
          revision: "1",
          status: "running",
          backend: "worker",
          startedAt: 0,
          progress: { phase: "Matching", completed: 1, total: 2 },
        }}
        onCancel={() => undefined}
      />
      <Dialog
        open={false}
        onOpenChange={() => undefined}
        title="Add node"
        size="large"
        closeIcon={<Icon name="minimize" />}
        closeLabel="Minimize task"
      >
        Content
      </Dialog>
      <Snackbar
        open={false}
        width="wide"
        onOpenChange={() => undefined}
        announcement="Copying icons"
      >
        <Button>Task action</Button>
      </Snackbar>
      <Dialog open={false} closeDisabled onOpenChange={() => undefined} title="Committing">
        Wait
      </Dialog>
    </>
  );
}
