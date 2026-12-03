import Button from "components/Button/Button";
import Dropdown from "components/Dropdown/Dropdown";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Select from "components/Select/Select";
import Dialog from "components/Dialog/Dialog";
import Input from "components/Input/Input";
import DropdownTrigger from "components/Dropdown/DropdownTrigger";

<Button animation="press">Action</Button>;
<Button animation="scale">Alias</Button>;
<Button animation="none">Static</Button>;
<Dropdown
  animation="fade"
  trigger={({ toggle }) => (
    <Button animation="none" onClick={toggle}>
      Open
    </Button>
  )}
>
  Content
</Dropdown>;
<ExpandableCard animation="expand" title="Rules">
  Fields
</ExpandableCard>;
<ExpandableCard title="Flush rules">Fields</ExpandableCard>;
<DropdownTrigger open={false} popupRole="dialog" variant="default">
  Settings
</DropdownTrigger>;
<DropdownTrigger open={false} animation="feedback">
  Actions
</DropdownTrigger>;
<Select animation="expand" width="content" options={[]} />;
<Dialog animation="fade" open={false} title="Modal" onOpenChange={() => undefined}>
  Content
</Dialog>;
<Input animation="none" aria-label="Static input" />;
// @ts-expect-error Action buttons cannot use a disclosure reveal.
<Button animation="expand">Wrong interaction</Button>;
// @ts-expect-error Select triggers cannot use press scaling.
<Select animation="press" options={[]} />;
// @ts-expect-error Reveal animation names are checked on compound dropdowns.
<Dropdown animation="bounce" trigger={() => <Button>Open</Button>}>
  Content
</Dropdown>;
// @ts-expect-error Static input feedback cannot use a popup placement effect.
<Input animation="slide" />;
// @ts-expect-error Dropdown triggers reveal a popup rather than scaling on activation.
<DropdownTrigger open={false} animation="press">
  Wrong interaction
</DropdownTrigger>;
// @ts-expect-error Loading feedback belongs to the operation, not this stable dropdown trigger.
<DropdownTrigger open={false} loading>
  Wrong feedback
</DropdownTrigger>;
