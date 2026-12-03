import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { BreadcrumbProps } from "components/Breadcrumb/Breadcrumb.d";
import structureStyles from "components/Breadcrumb/Breadcrumb.module.css";
import { cx } from "components/shared/types";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("Breadcrumb", structureStyles, motionStyles);

/** Renders Breadcrumb using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed BreadcrumbProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Breadcrumb({
  animation = "default",
  items,
  label: labelOverride,
  className,
}: BreadcrumbProps): React.ReactElement {
  "use memo";
  const { t } = useTranslation();
  const label = labelOverride ?? t("ui.breadcrumb");

  return (
    <nav data-dv-animation={animation} aria-label={label} className={cx(styles.nav, className)}>
      <ol>
        {items.map(
          /** Runs the items.map; produces <li key={item.id}> {item.current || !item.onSelect ? <span aria-current={item.current ? "location" : undefined}>{item.label}</span> : <button type="button" onC…. Inputs: item, index. Returns: Element. */ (
            item,
            index,
          ) => (
            <li key={item.id}>
              {item.current || !item.onSelect ? (
                <span aria-current={item.current ? "location" : undefined}>{item.label}</span>
              ) : (
                <button
                  type="button"
                  data-press-feedback={animation !== "none"}
                  onClick={
                    /** Activates the selected ancestor after native release. No arguments. Returns: void. */ () =>
                      item.onSelect?.()
                  }
                >
                  <span data-press-surface="true" className={styles.pressContent}>
                    {item.label}
                  </span>
                </button>
              )}
              {index < items.length - 1 ? (
                <span data-dv-animation={animation} aria-hidden="true" className={styles.separator}>
                  /
                </span>
              ) : null}
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}

export type { BreadcrumbItem, BreadcrumbProps } from "components/Breadcrumb/Breadcrumb.d";
