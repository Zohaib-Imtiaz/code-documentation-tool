import Button from "components/Button/Button";
import Dropdown from "components/Dropdown/Dropdown";
import DropdownTrigger from "components/Dropdown/DropdownTrigger";
import Field from "components/Field/Field";
import Icon from "components/Icon/Icon";
import Select from "components/Select/Select";
import type { IconThemeDropdownProps } from "features/Toolbar/IconThemeDropdown.d";
import type { ToolbarIconTheme } from "features/Toolbar/Toolbar.d";
import styles from "features/Toolbar/Toolbar.module.css";
import { useState } from "react";
import { runApplicationAction } from "runtime/feedback-controller";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

const iconThemeOptions: ReadonlyArray<{ value: ToolbarIconTheme; label: string }> = [
  { value: "lucide", label: "Lucide Colored" },
  { value: "material", label: "Material Design" },
  { value: "outline", label: "Lucide Outline" },
  { value: "compact", label: "Lucide Compact" },
  { value: "custom", label: "Custom Icon" },
];

/** Renders IconThemeDropdown using its typed props and shared theme/component contracts; exposes dialog semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed IconThemeDropdownProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function IconThemeDropdown({
  commands,
}: IconThemeDropdownProps): React.ReactElement {
  const { t, source } = useTranslation();

  const [open, setOpen] = useState(false);
  const savedTheme = useApplicationSelector(
    /** Reads state.user.settings.iconTheme || "lucide" for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.user.settings.iconTheme || "lucide",
  );
  const activeIconTheme =
    (
      { emoji: "lucide", unicode: "outline", brackets: "compact" } as Record<
        string,
        ToolbarIconTheme
      >
    )[savedTheme] ?? (savedTheme as ToolbarIconTheme);

  return (
    <Dropdown
      label={t("ui.icon.theme.settings")}
      placement="bottom-left"
      size="wide"
      padding="comfortable"
      overflow="visible"
      open={open}
      onOpenChange={setOpen}
      trigger={
        /** Renders the shared dropdown trigger without loading or press scaling; popup visibility remains controlled here. Inputs: trigger context. Returns: the labelled trigger. */ ({
          toggle,
        }) => (
          <DropdownTrigger
            startIcon={<Icon name="palette" />}
            size="compact"
            variant="default"
            popupRole="dialog"
            open={open}
            onClick={toggle}
          >
            {t("ui.icon.theme")}
          </DropdownTrigger>
        )
      }
    >
      <div className={styles.iconThemePanel} role="dialog" aria-label={t("ui.icon.theme.settings")}>
        <Field
          labelBehavior="caption"
          id="icon-theme-select"
          label={t("ui.icon.theme.preset")}
          variant="compact"
        >
          {
            /** Binds the preset Select to the caption's accessibility contract. Inputs: field control properties. Returns: a Select with localized built-in preset labels and stable values. */ ({
              controlProps,
            }) => (
              <Select<ToolbarIconTheme>
                {...controlProps}
                options={iconThemeOptions.map(
                  /** Localizes preset display labels without changing their stable values. Inputs: option. Returns: localized option. */ (
                    option,
                  ) => ({ ...option, label: source(option.label) }),
                )}
                value={activeIconTheme}
                aria-label={t("ui.icon.theme.preset.3e5042")}
                placement="bottom-left"
                onValueChange={
                  /** Runs the onValueChange event/render callback; delegates to runApplicationAction. Inputs: value. Returns: void; effect only. Guards: value. */ (
                    value,
                  ) => {
                    if (value)
                      void runApplicationAction(
                        "Icon theme could not be changed",
                        /** Runs the runApplicationAction callback; produces commands?.changeIconTheme(value). No arguments. Returns: void | Promise<void> | undefined. */ () =>
                          commands?.changeIconTheme(value),
                      );
                  }
                }
              />
            )
          }
        </Field>
        <Button
          startIcon={<Icon name="settings" />}
          size="compact"
          variant="default"
          block
          onClick={
            /** Runs the onClick event/render callback; delegates to commands?.openCustomIconManager. No arguments. Returns: void; effect only. */ () => {
              setOpen(false);
              void commands?.openCustomIconManager();
            }
          }
        >
          {t("ui.manage.custom.icons")}
        </Button>
      </div>
    </Dropdown>
  );
}

export type { IconThemeDropdownProps } from "features/Toolbar/IconThemeDropdown.d";
