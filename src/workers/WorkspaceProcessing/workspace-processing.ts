import {
  getDocumentationHealth,
  getDocumentationWorkItems,
} from "core/Documentation/Documentation";
import { parsePersistedVersionSnapshot } from "core/Versions/Versions.serialization";
import {
  normalizeWorkspaceMetadata,
  withCompleteWorkspaceRules,
} from "core/Workspace/Workspace.configuration";
import {
  MAX_WORKSPACE_JSON_BYTES,
  parseWorkspaceImport,
} from "core/Workspace/Workspace.validation";
import { createWorkspaceFilterEvaluation } from "core/WorkspaceFilters/WorkspaceFilters";
import type { DirectoryNode } from "state/application-store";
import type {
  FilterResult,
  ProgressReporter,
  WorkspaceTaskKind,
  WorkspaceTaskMap,
  WorkspaceWorkerRequest,
} from "workers/WorkspaceProcessing/workspace-protocol.d";

/** Checks the configured JSON size limit before parsing unknown data for task-specific validation.
 * @param text Typed text input.
 * @param progress Typed progress input.
 * @returns unknown produced by the described calculation or render.
 * @remarks Branches on new TextEncoder().encode(text).byteLength > MAX_WORKSPACE_JSON_BYTES.
 * @throws new Error("Workspace JSON exceeds the 32 MiB limit.")
 */
function parseJson(text: string, progress: ProgressReporter): unknown {
  progress({ phase: "Reading JSON" });
  if (new TextEncoder().encode(text).byteLength > MAX_WORKSPACE_JSON_BYTES)
    throw new Error("Workspace JSON exceeds the 32 MiB limit.");
  return JSON.parse(text) as unknown;
}

/** Traverses owned filter input, reports actual progress and returns matched/ancestor paths plus required folder expansion.
 * @param input Validated command input or unknown external data to validate before use.
 * @param progress Typed progress input.
 * @returns FilterResult produced by the described calculation or render.
 * @remarks Branches on evaluation.matchesNode(node); index % 1024 === 0 || index + 1 === nodes.length; matched.has(node.path) || node.children?.some((child) => ancestors.has(child.path)). Assignments: index, expansion[node.path].
 */
function filterTree(
  input: WorkspaceTaskMap["filter"]["input"],
  progress: ProgressReporter,
): FilterResult {
  const evaluation = createWorkspaceFilterEvaluation(input.criteria, {
    workspaceLayers: input.layers,
  });
  const nodes: DirectoryNode[] = [],
    stack = [input.root];
  while (stack.length) {
    const node = stack.pop()!;
    nodes.push(node);
    for (const child of node.children ?? []) stack.push(child);
  }
  const matched = new Set<string>(),
    ancestors = new Set<string>(),
    expansion: Record<string, boolean> = {};
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index]!;
    if (evaluation.matchesNode(node)) matched.add(node.path);
    if (index % 1024 === 0 || index + 1 === nodes.length)
      progress({ phase: "Matching nodes", completed: index + 1, total: nodes.length });
  }
  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const node = nodes[index]!;
    if (
      matched.has(node.path) ||
      node.children?.some(
        /** Runs the node.children?.some; produces ancestors.has(child.path). Inputs: child. Returns: boolean. */ (
          child,
        ) => ancestors.has(child.path),
      )
    ) {
      ancestors.add(node.path);
      if (node.type === "folder") expansion[node.path] = true;
    }
    if (index % 1024 === 0)
      progress({
        phase: "Preparing matching branches",
        completed: nodes.length - index,
        total: nodes.length,
      });
  }
  return { matched: [...matched], ancestors: [...ancestors], expansion };
}

/** Dispatches one validated import, version, filter or documentation request through the same pure algorithms used by direct processing.
 * @param request Typed request input.
 * @param progress Typed progress input.
 * @returns WorkspaceTaskMap[WorkspaceTaskKind]["result"] produced by the described calculation or render.
 */
export function processWorkspaceTask(
  request: WorkspaceWorkerRequest,
  progress: ProgressReporter,
): WorkspaceTaskMap[WorkspaceTaskKind]["result"] {
  switch (request.kind) {
    case "import": {
      const parsed = parseJson(request.input.text, progress);
      progress({ phase: "Validating workspace" });
      const input = parseWorkspaceImport(parsed);
      const configuration = withCompleteWorkspaceRules({
        ...request.input.configuration,
        ...(input.layers ? { layers: input.layers } : {}),
        ...(input.contentTags ? { contentTags: input.contentTags } : {}),
        ...(input.layerRules ? { layerRules: input.layerRules } : {}),
        ...(input.contentTagRules ? { contentTagRules: input.contentTagRules } : {}),
      });
      progress({ phase: "Normalizing metadata" });
      normalizeWorkspaceMetadata(configuration, input.treeData);
      return { input, configuration };
    }
    case "version": {
      const parsed = parseJson(request.input.text, progress);
      progress({ phase: "Validating saved version" });
      return parsePersistedVersionSnapshot(parsed, request.input.label);
    }
    case "documentation": {
      progress({ phase: "Calculating documentation health" });
      const health = getDocumentationHealth(request.input.root, request.input.configuration);
      progress({ phase: "Building and sorting work queue", completed: health.total });
      const items = getDocumentationWorkItems(request.input.root, request.input.configuration);
      progress({ phase: "Documentation ready", completed: health.total, total: health.total });
      return { health, items };
    }
    case "filter":
      return filterTree(request.input, progress);
  }
}
