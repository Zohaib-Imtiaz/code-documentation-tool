import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Popover from "components/Popover/Popover";
import type { Placement } from "components/shared/types";
import type { DemoCardProps } from "playground/components/ComponentPlaygroundPage.d";
import "playground/playground.css";
import { useState, type ReactElement, type ReactNode } from "react";
import { useTranslation } from "shared/localization/use-translation";

/** Renders Section using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed { id: string; title: string; description: string; children: ReactNode } fields; defaults are specified in the destructured signature.
 * @returns ReactElement produced by the described calculation or render.
 */
export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}): ReactElement {
  const { t } = useTranslation();

  return (
    <section id={id} className="playground-section" aria-labelledby={`${id}-title`}>
      <div className="section-heading">
        <div>
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{description}</p>
        </div>
        <Badge tone="muted">{t("ui.manual.playwright")}</Badge>
      </div>
      {children}
    </section>
  );
}

/** Renders DemoCard using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DemoCardProps fields; defaults are specified in the destructured signature.
 * @returns ReactElement produced by the described calculation or render.
 */
export function DemoCard({
  id,
  title,
  description,
  className,
  children,
}: DemoCardProps): ReactElement {
  return (
    <article className={`component-card ${className ?? ""}`} aria-labelledby={`${id}-title`}>
      <div className="component-card-heading">
        <h3 id={`${id}-title`}>{title}</h3>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="component-card-body">{children}</div>
    </article>
  );
}

/** Renders PlacementDemo using its typed props and shared theme/component contracts; exposes status semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed { placement: Placement } fields; defaults are specified in the destructured signature.
 * @returns ReactElement produced by the described calculation or render.
 */
export function PlacementDemo({ placement }: { placement: Placement }): ReactElement {
  const { t } = useTranslation();

  const [open, setOpen] = useState(false);
  return (
    <div className="placement-demo">
      <Popover
        open={open}
        onOpenChange={
          /** Handles onOpenChange for the owning control through the supplied state/callback contract. Inputs: next. Returns: void; effect only. */ (
            next,
          ) => setOpen(next)
        }
        placement={placement}
        trigger={
          <Button
            variant="secondary"
            size="compact"
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setOpen(
                  /** Computes the next Open state from !value; preserves unchanged fields through the returned value. Inputs: value. Returns: boolean. */ (
                    value,
                  ) => !value,
                )
            }
            aria-expanded={open}
          >
            {placement}
          </Button>
        }
      >
        <div role="status">
          {t("ui.popup.at")} {placement}
        </div>
      </Popover>
    </div>
  );
}
