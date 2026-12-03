import type {
  WorkspaceFilterCriteria,
  WorkspaceFilterEvaluation,
  WorkspaceFilterNodeType,
} from "core/WorkspaceFilters/WorkspaceFilters.d";
import type { DirectoryNode } from "state/application-store";

export const EMPTY_WORKSPACE_FILTER: WorkspaceFilterCriteria = Object.freeze({
  text: [],
  type: "",
  layer: "",
  content: [],
  ext: "",
  path: "",
  name: "",
  undocumented: false,
  untagged: false,
  unassigned: false,
});

/** Splits search text into tokens while preserving quoted command values.
 * @param rawQuery Typed rawQuery input.
 * @returns string[] produced by the described calculation or render.
 * @remarks Branches on escaped; character === "\\" && quoted; character === '"'. Assignments: current, escaped, quoted.
 */
function tokenizeSearchQuery(rawQuery: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quoted = false;
  let escaped = false;
  for (const character of rawQuery.trim()) {
    if (escaped) {
      current += character;
      escaped = false;
    } else if (character === "\\" && quoted) {
      escaped = true;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (/\s/.test(character) && !quoted) {
      if (current) tokens.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  if (escaped) current += "\\";
  if (current) tokens.push(current);
  return tokens;
}

/** Parses supported text, type, layer, content, extension, path and health filter commands into criteria.
 * @param rawQuery Typed rawQuery input.
 * @returns WorkspaceFilterCriteria produced by the described calculation or render.
 * @remarks Branches on lower === "undocumented" || lower === "untagged" || lower === "unassigned"; match; ["path", "name", "layer", "type", "ext"].includes(activeCommand ?? ""). Assignments: criteria[lower], activeCommand, criteria.content[lastIndex].
 */
export function parseWorkspaceSearchQuery(rawQuery: string): WorkspaceFilterCriteria {
  const criteria: WorkspaceFilterCriteria = {
    ...EMPTY_WORKSPACE_FILTER,
    text: [],
    content: [],
  };
  const commandPattern = /^(type|layer|content|tag|ext|path|name):(.*)$/i;
  let activeCommand: string | null = null;

  /** Appends one command value to search text using the query quoting rules.
   * @param command Typed command input.
   * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !clean; command === "content" || command === "tag"; command === "type" && (clean.toLowerCase() === "file" || clean.toLowerCase() === "folder"). Assignments: criteria.type, criteria.layer, criteria.ext, criteria.path, criteria.name.
   */
  const appendCommandValue = (command: string, value: string): void => {
    const clean = value.trim();
    if (!clean) return;
    if (command === "content" || command === "tag") criteria.content.push(clean.toLowerCase());
    else if (
      command === "type" &&
      (clean.toLowerCase() === "file" || clean.toLowerCase() === "folder")
    )
      criteria.type = clean.toLowerCase() as WorkspaceFilterNodeType;
    else if (command === "layer") criteria.layer = clean.toLowerCase();
    else if (command === "ext") criteria.ext = clean.toLowerCase().replace(/^\./, "");
    else if (command === "path") criteria.path = clean;
    else if (command === "name") criteria.name = clean;
  };

  for (const token of tokenizeSearchQuery(String(rawQuery ?? ""))) {
    const lower = token.toLowerCase();
    if (lower === "undocumented" || lower === "untagged" || lower === "unassigned") {
      criteria[lower] = true;
      activeCommand = null;
      continue;
    }
    const match = token.match(commandPattern);
    if (match) {
      activeCommand = match[1]?.toLowerCase() ?? null;
      appendCommandValue(
        activeCommand === "tag" ? "content" : (activeCommand ?? ""),
        match[2] ?? "",
      );
      continue;
    }
    if (["path", "name", "layer", "type", "ext"].includes(activeCommand ?? "")) {
      const key = activeCommand as "path" | "name" | "layer" | "type" | "ext";
      appendCommandValue(key, `${criteria[key]} ${token}`.trim());
    } else if (activeCommand === "content" || activeCommand === "tag") {
      const lastIndex = criteria.content.length - 1;
      if (lastIndex >= 0)
        criteria.content[lastIndex] = `${criteria.content[lastIndex]} ${token}`
          .trim()
          .toLowerCase();
      else criteria.text.push(lower);
    } else {
      criteria.text.push(lower);
    }
  }
  return criteria;
}

/** Quotes and escapes a command value when whitespace or delimiters require it.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 */
export function quoteWorkspaceSearchValue(value: string): string {
  const clean = String(value ?? "").trim();
  return /\s/.test(clean) ? `"${clean.replace(/"/g, '\\"')}"` : clean;
}

/** Serializes filter criteria into the supported search command syntax.
 * @param input Validated command input or unknown external data to validate before use.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on text; input.type; input.layer.
 */
export function buildWorkspaceSearchQuery(input: {
  text?: string;
  type?: WorkspaceFilterNodeType;
  layer?: string;
  contentTags?: readonly string[];
  ext?: string;
  path?: string;
  name?: string;
  undocumented?: boolean;
  untagged?: boolean;
  unassigned?: boolean;
}): string {
  const terms: string[] = [];
  const text = String(input.text ?? "").trim();
  if (text) terms.push(...tokenizeSearchQuery(text).map(quoteWorkspaceSearchValue));
  if (input.type) terms.push(`type:${quoteWorkspaceSearchValue(input.type)}`);
  if (input.layer) terms.push(`layer:${quoteWorkspaceSearchValue(input.layer)}`);
  input.contentTags?.forEach(
    /** Runs the input.contentTags?.forEach; delegates to terms.push, quoteWorkspaceSearchValue, tag.toLowerCase. Inputs: tag. Returns: void; effect only. Guards: tag. */ (
      tag,
    ) => {
      if (tag) terms.push(`content:${quoteWorkspaceSearchValue(tag.toLowerCase())}`);
    },
  );
  const extension = String(input.ext ?? "")
    .trim()
    .replace(/^\./, "");
  if (extension) terms.push(`ext:${quoteWorkspaceSearchValue(extension)}`);
  if (input.path) terms.push(`path:${quoteWorkspaceSearchValue(input.path)}`);
  if (input.name) terms.push(`name:${quoteWorkspaceSearchValue(input.name)}`);
  if (input.undocumented) terms.push("undocumented");
  if (input.untagged) terms.push("untagged");
  if (input.unassigned) terms.push("unassigned");
  return terms.join(" ");
}

/** Implements isMeaningfulDescription within core/WorkspaceFilters/WorkspaceFilters; produces typeof value === "string" && Boolean(value.trim()) && !/^Directory containing |^Source file \(/.test(value).
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns boolean produced by the described calculation or render.
 */
function isMeaningfulDescription(value: unknown): boolean {
  return (
    typeof value === "string" &&
    Boolean(value.trim()) &&
    !/^Directory containing |^Source file \(/.test(value)
  );
}

/** Implements isMeaningfulPurpose within core/WorkspaceFilters/WorkspaceFilters; produces typeof value === "string" && Boolean(value.trim()) && !/^System target directory for |^Module asset for /.test(value).
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns boolean produced by the described calculation or render.
 */
function isMeaningfulPurpose(value: unknown): boolean {
  return (
    typeof value === "string" &&
    Boolean(value.trim()) &&
    !/^System target directory for |^Module asset for /.test(value)
  );
}

/** Creates a memoized node/descendant matcher and health cache for one immutable criteria/color configuration.
 * @param criteria Typed criteria input.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns WorkspaceFilterEvaluation produced by the described calculation or render.
 */
export function createWorkspaceFilterEvaluation(
  criteria: WorkspaceFilterCriteria,
  options: { workspaceLayers?: Record<string, string> } = {},
): WorkspaceFilterEvaluation {
  const matchCache = new WeakMap<DirectoryNode, boolean>();
  const subtreeMatchCache = new WeakMap<DirectoryNode, boolean>();
  const healthCache = new WeakMap<DirectoryNode, { described: number; purposeful: number }>();
  const workspaceLayers = options.workspaceLayers ?? {};

  /** Implements getNodeHealthStats within core/WorkspaceFilters/WorkspaceFilters; produces cached or stats.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns { described: number; purposeful: number } produced by the described calculation or render.
   * @remarks Branches on cached.
   */
  const getNodeHealthStats = (node: DirectoryNode): { described: number; purposeful: number } => {
    const cached = healthCache.get(node);
    if (cached) return cached;
    const stats = {
      described: isMeaningfulDescription(node.description) ? 1 : 0,
      purposeful: isMeaningfulPurpose(node.purpose) ? 1 : 0,
    };
    node.children?.forEach(
      /** Runs the node.children?.forEach; delegates to getNodeHealthStats. Inputs: child. Returns: void; effect only. Updates: stats.described, stats.purposeful. */ (
        child,
      ) => {
        const childStats = getNodeHealthStats(child);
        stats.described += childStats.described;
        stats.purposeful += childStats.purposeful;
      },
    );
    healthCache.set(node, stats);
    return stats;
  };

  /** Implements matchesNode within core/WorkspaceFilters/WorkspaceFilters; produces cached or matches.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns boolean produced by the described calculation or render.
   * @remarks Branches on cached !== undefined.
   */
  const matchesNode = (node: DirectoryNode): boolean => {
    const cached = matchCache.get(node);
    if (cached !== undefined) return cached;
    const searchableText =
      `${node.name} ${node.description ?? ""} ${node.purpose ?? ""}`.toLowerCase();
    const extension = node.name.includes(".")
      ? (node.name.split(".").at(-1)?.toLowerCase() ?? "")
      : "";
    const contentTags = node.contentTags ?? [];
    const health = criteria.undocumented ? getNodeHealthStats(node) : null;
    const matches =
      criteria.text.every(
        /** Runs the criteria.text.every; produces searchableText.includes(term.toLowerCase()). Inputs: term. Returns: boolean. */ (
          term,
        ) => searchableText.includes(term.toLowerCase()),
      ) &&
      (!criteria.type || node.type === criteria.type) &&
      (!criteria.layer || (node.layer ?? "").toLowerCase() === criteria.layer) &&
      (!criteria.content.length ||
        criteria.content.some(
          /** Runs the criteria.content.some; produces contentTags.some((tag) => tag.toLowerCase() === wanted). Inputs: wanted. Returns: boolean. */ (
            wanted,
          ) =>
            contentTags.some(
              /** Runs the contentTags.some; produces tag.toLowerCase() === wanted. Inputs: tag. Returns: boolean. */ (
                tag,
              ) => tag.toLowerCase() === wanted,
            ),
        )) &&
      (!criteria.ext || extension === criteria.ext) &&
      (!criteria.path || node.path.toLowerCase().includes(criteria.path.toLowerCase())) &&
      (!criteria.name || node.name.toLowerCase().includes(criteria.name.toLowerCase())) &&
      (!criteria.undocumented ||
        Boolean(health && (health.described === 0 || health.purposeful === 0))) &&
      (!criteria.untagged || contentTags.length === 0) &&
      (!criteria.unassigned || !node.layer || !workspaceLayers[node.layer]);
    matchCache.set(node, matches);
    return matches;
  };

  /** Implements hasMatch within core/WorkspaceFilters/WorkspaceFilters; produces cached or result.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns boolean produced by the described calculation or render.
   * @remarks Branches on cached !== undefined.
   */
  const hasMatch = (node: DirectoryNode): boolean => {
    const cached = subtreeMatchCache.get(node);
    if (cached !== undefined) return cached;
    const result = matchesNode(node) || Boolean(node.children?.some(hasMatch));
    subtreeMatchCache.set(node, result);
    return result;
  };
  return { matchesNode, hasMatch, getNodeHealthStats };
}

/** Collects ancestor folders that need expansion to reveal all matches for the current filter.
 * @param root Workspace root or authorized directory captured by the caller.
 * @param evaluation Typed evaluation input.
 * @returns Record<string, boolean> produced by the described calculation or render.
 * @remarks Branches on root.
 */
export function getMatchingFolderExpansion(
  root: DirectoryNode | null,
  evaluation: WorkspaceFilterEvaluation,
): Record<string, boolean> {
  const expanded: Record<string, boolean> = {};

  /** Implements visit within core/WorkspaceFilters/WorkspaceFilters; delegates to evaluation.hasMatch, node.children?.forEach.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on node.type !== "folder" || !evaluation.hasMatch(node). Assignments: expanded[node.path].
   */
  const visit = (node: DirectoryNode): void => {
    if (node.type !== "folder" || !evaluation.hasMatch(node)) return;
    expanded[node.path] = true;
    node.children?.forEach(visit);
  };
  if (root) visit(root);
  return expanded;
}

export type {
  WorkspaceFilterCriteria,
  WorkspaceFilterEvaluation,
  WorkspaceFilterNodeType,
} from "core/WorkspaceFilters/WorkspaceFilters.d";
