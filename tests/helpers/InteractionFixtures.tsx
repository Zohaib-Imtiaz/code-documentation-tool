import { useState } from "react";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Field from "components/Field/Field";
import MenuButton from "components/MenuButton/MenuButton";
import Select from "components/Select/Select";

/** Supplies stable counters for native pointer-release, keyboard and nested-action assertions. */
export default function InteractionFixtures(): React.ReactElement {
  const [buttons, setButtons] = useState(0),
    [cards, setCards] = useState(0),
    [nested, setNested] = useState(0),
    [menus, setMenus] = useState(0);
  const options = [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta" },
  ];
  return (
    <section aria-label="Boundary interaction fixtures" style={{ display: "grid", gap: 12 }}>
      <Button variant="primary" onClick={() => setButtons((value) => value + 1)}>
        Edge button
      </Button>
      <output aria-label="Button activations">{buttons}</output>
      <Button disabled onClick={() => setButtons((value) => value + 1)}>
        Disabled edge button
      </Button>
      <Button
        loading
        loadingLabel="Loading edge button"
        onClick={() => setButtons((value) => value + 1)}
      >
        Loading edge button
      </Button>
      <Card
        as="button"
        type="button"
        interactive
        padding="default"
        onClick={() => setCards((value) => value + 1)}
      >
        Edge card
      </Card>
      <Card
        as="div"
        role="button"
        interactive
        padding="default"
        onClick={() => setCards((value) => value + 1)}
      >
        <Button onClick={() => setNested((value) => value + 1)}>Nested action</Button>
      </Card>
      <output aria-label="Card activations">{cards}</output>
      <output aria-label="Nested activations">{nested}</output>
      <MenuButton
        label="Edge menu"
        items={[
          { id: "action", label: "Edge menu item", onSelect: () => setMenus((value) => value + 1) },
        ]}
      />
      <output aria-label="Menu activations">{menus}</output>
      <Field label="Boundary single" labelBehavior="caption">
        {({ controlProps }) => <Select {...controlProps} options={options} />}
      </Field>
      <Field label="Boundary multiple" labelBehavior="caption">
        {({ controlProps }) => <Select {...controlProps} mode="multiple" options={options} />}
      </Field>
      <ExpandableCard title="Edge disclosure">
        <span>Expanded rule content</span>
      </ExpandableCard>
    </section>
  );
}
