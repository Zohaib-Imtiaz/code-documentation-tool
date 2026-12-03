import { createWorkspaceFilterEvaluation } from "core/WorkspaceFilters/WorkspaceFilters";
import type {
  WorkspaceFilterCriteria,
  WorkspaceFilterEvaluation,
} from "core/WorkspaceFilters/WorkspaceFilters.d";
const preparedRoots = new WeakMap<WorkspaceFilterEvaluation, object>();
const evaluations = new WeakMap<
  WorkspaceFilterCriteria,
  WeakMap<Record<string, string>, WorkspaceFilterEvaluation>
>();

/** Reuses the prepared WeakMap filter evaluation for exact input identities or builds a fresh direct evaluation.
 * @param criteria Typed criteria input.
 * @param layers Typed layers input.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns WorkspaceFilterEvaluation produced by the described calculation or render.
 * @remarks Branches on !byLayers; !evaluation; root && preparedRoots.has(evaluation) && preparedRoots.get(evaluation) !== root. Assignments: byLayers, evaluation.
 */
export function getWorkspaceFilterEvaluation(
  criteria: WorkspaceFilterCriteria,
  layers: Record<string, string>,
  root?: object | null,
): WorkspaceFilterEvaluation {
  let byLayers = evaluations.get(criteria);
  if (!byLayers) {
    byLayers = new WeakMap();
    evaluations.set(criteria, byLayers);
  }
  let evaluation = byLayers.get(layers);
  if (!evaluation) {
    evaluation = createWorkspaceFilterEvaluation(criteria, { workspaceLayers: layers });
    byLayers.set(layers, evaluation);
  }
  if (root && preparedRoots.has(evaluation) && preparedRoots.get(evaluation) !== root) {
    evaluation = createWorkspaceFilterEvaluation(criteria, { workspaceLayers: layers });
    byLayers.set(layers, evaluation);
  }
  return evaluation;
}

/** Seeds a filter evaluation from worker-produced matched/ancestor paths for an unchanged root and criteria.
 * @param criteria Typed criteria input.
 * @param layers Typed layers input.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param result Typed result input.
 * @returns WorkspaceFilterEvaluation produced by the described calculation or render.
 * @remarks Assignments: evaluation.matchesNode, evaluation.hasMatch.
 */
export function prepareWorkspaceFilterEvaluation(
  criteria: WorkspaceFilterCriteria,
  layers: Record<string, string>,
  root: object,
  result: { matched: readonly string[]; ancestors: readonly string[] },
): WorkspaceFilterEvaluation {
  const matched = new Set(result.matched),
    ancestors = new Set(result.ancestors);
  const evaluation = getWorkspaceFilterEvaluation(criteria, layers);
  preparedRoots.set(evaluation, root);
  evaluation.matchesNode =
    /** Runs the local callback; produces matched.has(node.path). Inputs: node. Returns: boolean. */ (
      node,
    ) => matched.has(node.path);
  evaluation.hasMatch =
    /** Runs the local callback; produces ancestors.has(node.path). Inputs: node. Returns: boolean. */ (
      node,
    ) => ancestors.has(node.path);
  return evaluation;
}
