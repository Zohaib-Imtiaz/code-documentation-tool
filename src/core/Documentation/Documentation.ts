import type {
  DocumentationConfiguration,
  DocumentationHealth,
  DocumentationScope,
  DocumentationWarningState,
  DocumentationWorkItem,
} from "core/Documentation/Documentation.d";
import { getDocumentationCache } from "core/Documentation/documentation-cache";
import { getDocumentationItemOrder } from "core/Documentation/documentation-order-cache";
import { findWorkspaceTreeNode } from "core/WorkspaceTree/WorkspaceTree";
import type { DirectoryNode } from "state/application-store";

/** Derives missing-description and missing-purpose warnings for a node without mutating its documentation.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @returns DocumentationWarningState produced by the described calculation or render.
 */
export function getDocumentationWarningState(
  node: DirectoryNode | null | undefined,
): DocumentationWarningState {
  const description = String(node?.description ?? "");
  const purpose = String(node?.purpose ?? "");
  const descriptionGenerated = /^Directory containing |^Source file \(/.test(description);
  const purposeGenerated = /^System target directory for |^Module asset for /.test(purpose);
  const descriptionUndocumented = !description.trim();
  const purposeUndocumented = !purpose.trim();
  return {
    descriptionGenerated,
    purposeGenerated,
    descriptionUndocumented,
    purposeUndocumented,
    descriptionStatus: descriptionGenerated
      ? "generated"
      : descriptionUndocumented
        ? "undocumented"
        : "documented",
    purposeStatus: purposeGenerated
      ? "generated"
      : purposeUndocumented
        ? "undocumented"
        : "documented",
    descriptionWarning: descriptionGenerated
      ? "Generated scanner description — replace it with project-specific documentation."
      : descriptionUndocumented
        ? "Undocumented — add project-specific documentation."
        : "",
    purposeWarning: purposeGenerated
      ? "Generated scanner purpose — replace it with project-specific purpose."
      : purposeUndocumented
        ? "Undocumented — add project-specific purpose."
        : "",
  };
}

/** Checks whether description text contains meaningful documentation rather than an empty or placeholder value.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @returns boolean produced by the described calculation or render.
 */
export function isMeaningfullyDescribed(node: DirectoryNode | null | undefined): boolean {
  return Boolean(
    node?.description && !/^Directory containing |^Source file \(/.test(node.description),
  );
}

/** Checks whether purpose text contains meaningful documentation rather than an empty or placeholder value.
 * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
 * @returns boolean produced by the described calculation or render.
 */
export function isMeaningfullyPurposeful(node: DirectoryNode | null | undefined): boolean {
  return Boolean(
    node?.purpose && !/^System target directory for |^Module asset for /.test(node.purpose),
  );
}

const healthKeys = [
  "total",
  "described",
  "purposeful",
  "tagged",
  "contentTagged",
  "unassigned",
  "generatedDescription",
  "generatedPurpose",
] as const;

/** Aggregates cached branch health and architecture coverage for the supplied tree/configuration.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns Readonly<DocumentationHealth> produced by the described calculation or render.
 */
export function getDocumentationHealth(
  root: DirectoryNode | null,
  configuration: DocumentationConfiguration = {},
): Readonly<DocumentationHealth> {
  const cache = getDocumentationCache(configuration).health;
  const layers = configuration.layers ?? {},
    contentTags = configuration.contentTags ?? {};

  /** Implements empty within core/Documentation/Documentation; produces ({ total: 0, described: 0, purposeful: 0, tagged: 0, contentTagged: 0, unassigned: 0, generatedDescription: 0, generatedPurpose: 0 }).
   * @returns DocumentationHealth produced by the described calculation or render.
   */
  const empty = (): DocumentationHealth => ({
    total: 0,
    described: 0,
    purposeful: 0,
    tagged: 0,
    contentTagged: 0,
    unassigned: 0,
    generatedDescription: 0,
    generatedPurpose: 0,
  });

  /** Implements countNode within core/Documentation/Documentation; delegates to isMeaningfullyDescribed, isMeaningfullyPurposeful, getDocumentationWarningState, node.contentTags?.some.
   * @param stats Typed stats input.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on isMeaningfullyDescribed(node); isMeaningfullyPurposeful(node); warnings.descriptionGenerated. Assignments: stats.total, stats.described, stats.purposeful, stats.generatedDescription, stats.generatedPurpose.
   */
  const countNode = (stats: DocumentationHealth, node: DirectoryNode): void => {
    stats.total += 1;
    if (isMeaningfullyDescribed(node)) stats.described += 1;
    if (isMeaningfullyPurposeful(node)) stats.purposeful += 1;
    const warnings = getDocumentationWarningState(node);
    if (warnings.descriptionGenerated) stats.generatedDescription += 1;
    if (warnings.purposeGenerated) stats.generatedPurpose += 1;
    if (node.layer && layers[node.layer]) stats.tagged += 1;
    else stats.unassigned += 1;
    if (
      node.contentTags?.some(
        /** Runs the node.contentTags?.some; produces Boolean(contentTags[tag]). Inputs: tag. Returns: boolean. */ (
          tag,
        ) => Boolean(contentTags[tag]),
      )
    )
      stats.contentTagged += 1;
  };

  /** Implements collect within core/Documentation/Documentation; produces cached or result.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns Readonly<DocumentationHealth> produced by the described calculation or render.
   * @remarks Branches on cached; !child.children?.length. Assignments: stats[key].
   */
  const collect = (node: DirectoryNode): Readonly<DocumentationHealth> => {
    const cached = cache.get(node);
    if (cached) return cached;
    const stats = empty();
    countNode(stats, node);
    for (const child of node.children ?? []) {
      // Cache aggregates at branches; leaves accumulate directly, avoiding one
      // frozen object and WeakMap entry per file during the first traversal.
      if (!child.children?.length) countNode(stats, child);
      else {
        const childStats = collect(child);
        for (const key of healthKeys) stats[key] += childStats[key];
      }
    }
    const result = Object.freeze(stats);
    cache.set(node, result);
    return result;
  };
  return root ? collect(root) : Object.freeze(empty());
}

/** Converts documented and total counts into the displayed documentation percentage with an empty-tree policy.
 * @param stats Typed stats input.
 * @returns number produced by the described calculation or render.
 */
export function getDocumentationPercentage(stats: DocumentationHealth): number {
  return stats.total
    ? Math.round(((stats.described + stats.purposeful) / (stats.total * 2)) * 100)
    : 0;
}

/** Collects cached problem nodes with missing documentation or tags in stable priority order.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns readonly DocumentationWorkItem[] produced by the described calculation or render.
 * @remarks Branches on cached; root.
 */
export function getDocumentationWorkItems(
  root: DirectoryNode | null,
  configuration: DocumentationConfiguration = {},
): readonly DocumentationWorkItem[] {
  const cache = getDocumentationCache(configuration).items;
  const cached = root ? cache.get(root) : null;
  if (cached) return cached;
  const items: DocumentationWorkItem[] = [];
  const layers = configuration.layers ?? {};
  const contentTags = configuration.contentTags ?? {};

  /** Implements visit within core/Documentation/Documentation; delegates to getDocumentationWarningState, issues.push, isMeaningfullyDescribed, isMeaningfullyPurposeful, node.contentTags?.some.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on warnings.descriptionGenerated; !isMeaningfullyDescribed(node); warnings.purposeGenerated.
   */
  const visit = (node: DirectoryNode): void => {
    const issues: string[] = [];
    const warnings = getDocumentationWarningState(node);
    if (warnings.descriptionGenerated) issues.push("Generated description");
    else if (!isMeaningfullyDescribed(node)) issues.push("Missing description");
    if (warnings.purposeGenerated) issues.push("Generated purpose");
    else if (!isMeaningfullyPurposeful(node)) issues.push("Missing purpose");
    if (
      !node.contentTags?.some(
        /** Runs the node.contentTags?.some; produces Boolean(contentTags[tag]). Inputs: tag. Returns: boolean. */ (
          tag,
        ) => Boolean(contentTags[tag]),
      )
    )
      issues.push("Untagged");
    if (!node.layer || !layers[node.layer]) issues.push("Unassigned layer");
    if (issues.length)
      items.push(
        Object.freeze({
          path: node.path,
          name: node.name,
          type: node.type,
          issues: Object.freeze(issues),
          score: issues.length,
        }),
      );
    node.children?.forEach(visit);
  };
  if (root) visit(root);
  const result = Object.freeze(
    items.sort(
      /** Runs the items.sort; produces right.score - left.score || left.path.localeCompare(right.path). Inputs: left, right. Returns: number. */ (
        left,
        right,
      ) => right.score - left.score || left.path.localeCompare(right.path),
    ),
  );
  if (root) cache.set(root, result);
  return result;
}

/** Filters queue items by scope and normalized query without changing the original queue.
 * @param items Ordered consumer items; their identity and order determine rendered or navigation positions.
 * @param query Typed query input; defaults to "".
 * @returns DocumentationWorkItem[] produced by the described calculation or render.
 * @remarks Branches on !normalized.
 */
export function filterDocumentationWorkItems(
  items: readonly DocumentationWorkItem[],
  query = "",
): DocumentationWorkItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...items];
  return items.filter(
    /** Runs the items.filter; produces [item.path, item.name, item.type, ...item.issues].join(" ").toLowerCase().includes(normalized). Inputs: item. Returns: boolean. */ (
      item,
    ) =>
      [item.path, item.name, item.type, ...item.issues]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
  );
}

/** Keeps established queue order and selected-item placement across node edits, appending newly eligible problems.
 * @param currentItems Typed currentItems input.
 * @param orderedPaths Typed orderedPaths input.
 * @param activePath Typed activePath input.
 * @param activeSnapshot Typed activeSnapshot input.
 * @returns readonly DocumentationWorkItem[] produced by the described calculation or render.
 * @remarks Branches on !activePath || order.paths.has(activePath) || activeSnapshot?.path !== activePath || posi….
 */
export function stabilizeDocumentationWorkItems(
  currentItems: readonly DocumentationWorkItem[],
  orderedPaths: readonly string[],
  activePath: string | null,
  activeSnapshot: DocumentationWorkItem | null,
): readonly DocumentationWorkItem[] {
  const order = getDocumentationItemOrder(currentItems, orderedPaths);
  const position = activePath ? order.insertionPositions.get(activePath) : undefined;
  if (
    !activePath ||
    order.paths.has(activePath) ||
    activeSnapshot?.path !== activePath ||
    position === undefined
  )
    return order.items;
  // A resolved active card stays at its session position until the user moves on.
  return [
    ...order.items.slice(0, position),
    { ...activeSnapshot, issues: [], score: 0 },
    ...order.items.slice(position),
  ];
}

/** Chooses the current node, focused folder or full tree as the root of a requested documentation scope.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param scope Typed scope input.
 * @param selectedPath Typed selectedPath input.
 * @param focusRootPath Typed focusRootPath input.
 * @returns DirectoryNode | null produced by the described calculation or render.
 * @remarks Branches on !root || scope === "all"; scope === "focused"; selected.type === "folder".
 */
export function getDocumentationScopeRoot(
  root: DirectoryNode | null,
  scope: DocumentationScope,
  selectedPath: string | null,
  focusRootPath: string | null,
): DirectoryNode | null {
  if (!root || scope === "all") return root;
  if (scope === "focused") return focusRootPath ? findWorkspaceTreeNode(root, focusRootPath) : null;
  const selected = findWorkspaceTreeNode(root, selectedPath) ?? root;
  if (selected.type === "folder") return selected;
  const parentPath = selected.path.split("/").slice(0, -1).join("/");
  return findWorkspaceTreeNode(root, parentPath) ?? root;
}

/** Derives status counters for the requested documentation scope from cached work items and health.
 * @param stats Typed stats input.
 * @returns "Healthy" | "Needs attention" | "Needs documentation" produced by the described calculation or render.
 */
export function getDocumentationStatus(
  stats: DocumentationHealth,
): "Healthy" | "Needs attention" | "Needs documentation" {
  const percentage = getDocumentationPercentage(stats);
  return percentage >= 80 && stats.unassigned === 0
    ? "Healthy"
    : percentage >= 50
      ? "Needs attention"
      : "Needs documentation";
}

export type {
  DocumentationConfiguration,
  DocumentationHealth,
  DocumentationScope,
  DocumentationWarningState,
  DocumentationWorkItem,
} from "core/Documentation/Documentation.d";
