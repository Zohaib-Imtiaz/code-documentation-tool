import { applicationStore, setApplicationState } from "state/application-store";

/** Applies a workspace-only updater while retaining the previous store snapshot when no workspace value changes.
 * @param updater Typed updater input.
 * @returns No return value; applies the described interaction or side effect.
 */
export function updateWorkspace(
  updater: (
    workspace: ReturnType<typeof applicationStore.getSnapshot>["workspace"],
  ) => ReturnType<typeof applicationStore.getSnapshot>["workspace"],
): void {
  setApplicationState(
    /** Computes the next ApplicationState state from workspace === previous.workspace ? previous : { ...previous, workspace }; preserves unchanged fields through the returned value. Inputs: previous. Returns: ApplicationState. */ (
      previous,
    ) => {
      const workspace = updater(previous.workspace);
      return workspace === previous.workspace ? previous : { ...previous, workspace };
    },
  );
}
