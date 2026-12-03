import Button from "components/Button/Button";
import Dropdown from "components/Dropdown/Dropdown";
import ExpandableCard from "components/ExpandableCard/ExpandableCard";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import { useTranslation } from "shared/localization/use-translation";

/** Presents isolated motion contracts for manual and automated interaction checks without mutating application data.
 * @returns Action buttons, popup variants and a controlled-by-component disclosure with explicit accessible names.
 */
export default function MotionFixtures(): React.ReactElement {
  const { t } = useTranslation();

  return (
    <div className="stack" data-motion-fixtures="true">
      <div className="toolbar">
        <Button animation="press">{t("ui.press.motion")}</Button>
        <Button animation="none">{t("ui.no.button.motion")}</Button>
      </div>
      <Dropdown
        animation="expand"
        label={t("ui.expand.motion.popup")}
        trigger={
          /** Supplies a motion-free trigger while Dropdown owns reveal motion. Inputs: open and toggle. Returns: a native button. */ ({
            open,
            toggle,
          }) => (
            <Button animation="none" aria-expanded={open} onClick={toggle}>
              {t("ui.expand.popup")}
            </Button>
          )
        }
      >
        <Button animation="none">{t("ui.expand.popup.action")}</Button>
      </Dropdown>
      <Dropdown
        animation="fade"
        label={t("ui.fade.motion.popup")}
        trigger={
          /** Supplies the fade variant's trigger without press scaling. Inputs: open and toggle. Returns: a native button. */ ({
            open,
            toggle,
          }) => (
            <Button animation="none" aria-expanded={open} onClick={toggle}>
              {t("ui.fade.popup")}
            </Button>
          )
        }
      >
        <Button animation="none">{t("ui.fade.popup.action")}</Button>
      </Dropdown>
      <Dropdown
        animation="none"
        label={t("ui.static.motion.popup")}
        trigger={
          /** Supplies an entirely motion-free popup interaction. Inputs: open and toggle. Returns: a native button. */ ({
            open,
            toggle,
          }) => (
            <Button animation="none" aria-expanded={open} onClick={toggle}>
              {t("ui.static.popup")}
            </Button>
          )
        }
      >
        <Button animation="none">{t("ui.static.popup.action")}</Button>
      </Dropdown>
      <Field label={t("ui.motion.layer")} labelBehavior="caption">
        {
          /** Connects an inert caption with the single-select accessible name. Inputs: controlProps. Returns: a content-sized select. */ ({
            controlProps,
          }) => (
            <Select
              {...controlProps}
              width="content"
              options={[
                { value: "frontend", label: t("ui.frontend"), color: "#88c0d0" },
                { value: "backend", label: t("ui.backend"), color: "#a3be8c" },
              ]}
              defaultValue="frontend"
            />
          )
        }
      </Field>
      <ExpandableCard title={t("ui.expand.motion.card")} density="compact" animation="expand">
        <Input
          aria-label={t("ui.motion.card.input")}
          placeholder={t("ui.focus.and.close.to.check.hidden.content")}
        />
      </ExpandableCard>
      <ExpandableCard title={t("ui.static.motion.card")} density="compact" animation="none">
        <Input aria-label={t("ui.static.card.input")} />
      </ExpandableCard>
    </div>
  );
}
