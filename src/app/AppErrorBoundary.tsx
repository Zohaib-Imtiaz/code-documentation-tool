import type { AppErrorBoundaryProps, AppErrorBoundaryState } from "app/AppErrorBoundary.d";
import styles from "app/AppErrorBoundary.module.css";
import Button from "components/Button/Button";
import type { ContextType } from "react";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { LanguageContext } from "shared/localization/language-context";

export default class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  static contextType = LanguageContext;
  declare context: ContextType<typeof LanguageContext>;
  public state: AppErrorBoundaryState = { error: null };

  /** Implements getDerivedStateFromError within app/AppErrorBoundary; produces { error: reason instanceof Error ? reason : new Error(String(reason)) }.
   * @param reason Typed reason input.
   * @returns AppErrorBoundaryState produced by the described calculation or render.
   */
  public static getDerivedStateFromError(reason: unknown): AppErrorBoundaryState {
    return { error: reason instanceof Error ? reason : new Error(String(reason)) };
  }

  /** Implements componentDidCatch within app/AppErrorBoundary; delegates to console.error.
   * @param error Typed error input.
   * @param info Typed info input.
   * @returns No return value; applies the described interaction or side effect.
   */
  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[Directory Visualizer] ${this.props.scope} failed.`, error, info);
  }

  /** Implements render within app/AppErrorBoundary; produces this.props.children or ( <section className={styles.fallback} role="alert" aria-live="assertive"> <div className={styles.content}> <p className={styles.eyebrow}>{this.context.t("error.featureUnavailable")}</….
   * @returns ReactNode produced by the described calculation or render.
   * @remarks Branches on !this.state.error.
   */
  public render(): ReactNode {
    if (!this.state.error) return this.props.children;

    return (
      <section className={styles.fallback} role="alert" aria-live="assertive">
        <div className={styles.content}>
          <p className={styles.eyebrow}>{this.context.t("error.featureUnavailable")}</p>
          <h2>
            {this.context.t("error.display", { scope: this.context.source(this.props.scope) })}
          </h2>
          <p>{this.context.t("error.recovery")}</p>
          <details>
            <summary>{this.context.t("error.details")}</summary>
            <code>{this.state.error.message}</code>
          </details>
          <Button
            variant="primary"
            onClick={
              /** Runs the onClick event/render callback; produces window.location.reload(). No arguments. Returns: void; effect only. */ () =>
                window.location.reload()
            }
          >
            {this.context.t("error.reload")}
          </Button>
        </div>
      </section>
    );
  }
}
