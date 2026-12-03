import type { WorkspaceConfiguration, WorkspaceRule } from "core/Workspace/Workspace";
import type {
  WorkspaceContentTagRuleChange,
  WorkspaceLayerRuleChange,
  WorkspaceRuleApplicationResult,
} from "core/Workspace/Workspace.configuration.d";
import { DEFAULT_LAYER_RULES } from "defaults/architectural-layers";
import { DEFAULT_CONTENT_TAG_RULES } from "defaults/content-tags";
import type { DirectoryNode, NodeType } from "state/application-store";

const EMPTY_RULE: WorkspaceRule = { names: [], paths: [], extensions: [] };

/** Creates independent name/path/extension rule arrays so editable drafts cannot mutate saved rule entries.
 * @param rule Typed rule input.
 * @returns WorkspaceRule produced by the described calculation or render.
 */
function cloneRule(rule: WorkspaceRule | undefined): WorkspaceRule {
  return {
    names: Array.isArray(rule?.names) ? [...rule.names] : [],
    paths: Array.isArray(rule?.paths) ? [...rule.paths] : [],
    extensions: Array.isArray(rule?.extensions) ? [...rule.extensions] : [],
  };
}

/** Copies every rule into independent arrays for safe dialog and snapshot editing.
 * @param rules Typed rules input.
 * @returns Record<string, WorkspaceRule> produced by the described calculation or render.
 */
export function cloneWorkspaceRuleMap(
  rules: Readonly<Record<string, WorkspaceRule>>,
): Record<string, WorkspaceRule> {
  return Object.fromEntries(
    Object.entries(rules).map(
      /** Runs the Object.entries(rules).map; produces [name, cloneRule(rule)]. Inputs: argument1. Returns: [string, WorkspaceRule]. */ ([
        name,
        rule,
      ]) => [name, cloneRule(rule)],
    ),
  );
}

/** Returns a configured rule or a fresh empty rule for the requested layer/tag name.
 * @param rules Typed rules input.
 * @param name Typed name input.
 * @returns WorkspaceRule | undefined produced by the described calculation or render.
 */
function getRuleForName(
  rules: Readonly<Record<string, WorkspaceRule>> | undefined,
  name: string,
): WorkspaceRule | undefined {
  const canonical = Object.keys(rules ?? {}).find(
    /** Runs the Object.keys(rules ?? {}).find; produces key.trim().toLowerCase() === name.trim().toLowerCase(). Inputs: key. Returns: boolean. */ (
      key,
    ) => key.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  return canonical ? rules?.[canonical] : undefined;
}

/** Creates a complete rule map for the supplied color-label names, retaining configured matching rules.
 * @param values Typed values input.
 * @param rules Typed rules input.
 * @param defaults Typed defaults input; defaults to {}.
 * @returns Record<string, WorkspaceRule> produced by the described calculation or render.
 */
export function createWorkspaceRuleMap(
  values: Readonly<Record<string, string>>,
  rules: Readonly<Record<string, WorkspaceRule>> | undefined,
  defaults: Readonly<Record<string, WorkspaceRule>> = {},
): Record<string, WorkspaceRule> {
  return Object.fromEntries(
    Object.keys(values).map(
      /** Runs the Object.keys(values).map; produces [ name, cloneRule(getRuleForName(rules, name) ?? getRuleForName(defaults, name)), ]. Inputs: name. Returns: [string, WorkspaceRule]. */ (
        name,
      ) => [name, cloneRule(getRuleForName(rules, name) ?? getRuleForName(defaults, name))],
    ),
  );
}

/** Completes missing layer/tag rule entries while preserving validated configuration fields.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns WorkspaceConfiguration produced by the described calculation or render.
 */
export function withCompleteWorkspaceRules(
  configuration: WorkspaceConfiguration,
): WorkspaceConfiguration {
  return {
    ...configuration,
    layers: { ...configuration.layers },
    contentTags: { ...configuration.contentTags },
    layerRules: createWorkspaceRuleMap(
      configuration.layers,
      configuration.layerRules,
      DEFAULT_LAYER_RULES,
    ),
    contentTagRules: createWorkspaceRuleMap(
      configuration.contentTags,
      configuration.contentTagRules,
      DEFAULT_CONTENT_TAG_RULES,
    ),
  };
}

/** Matches a rule’s file/folder name pattern against the current node name.
 * @param name Typed name input.
 * @param patterns Typed patterns input.
 * @returns boolean produced by the described calculation or render.
 */
function matchesName(name: string, patterns: readonly string[]): boolean {
  const candidate = name.toLowerCase();
  return patterns.some(
    /** Runs the patterns.some; produces false or candidate.startsWith(pattern.slice(0, -1)). Inputs: entry. Returns: boolean. Guards: !pattern; pattern.endsWith("*"). */ (
      entry,
    ) => {
      const pattern = entry.trim().toLowerCase();
      if (!pattern) return false;
      if (pattern.endsWith("*")) return candidate.startsWith(pattern.slice(0, -1));
      return candidate === pattern;
    },
  );
}

/** Matches a rule’s glob/path pattern against the current node path.
 * @param path Root-relative node or asset path used by this operation.
 * @param patterns Typed patterns input.
 * @returns boolean produced by the described calculation or render.
 */
function matchesPath(path: string, patterns: readonly string[]): boolean {
  const candidate = path.toLowerCase();
  return patterns.some(
    /** Runs the patterns.some; produces Boolean(pattern) && candidate.includes(pattern). Inputs: entry. Returns: boolean. */ (
      entry,
    ) => {
      const pattern = entry.trim().toLowerCase();
      return Boolean(pattern) && candidate.includes(pattern);
    },
  );
}

/** Matches a rule’s normalized extension against file nodes.
 * @param name Typed name input.
 * @param patterns Typed patterns input.
 * @returns boolean produced by the described calculation or render.
 */
function matchesExtension(name: string, patterns: readonly string[]): boolean {
  const extension = name.includes(".") ? (name.split(".").pop()?.toLowerCase() ?? "") : "";
  return patterns.some(
    /** Runs the patterns.some; produces Boolean(pattern) && pattern === extension. Inputs: entry. Returns: boolean. */ (
      entry,
    ) => {
      const pattern = entry.trim().replace(/^\./, "").toLowerCase();
      return Boolean(pattern) && pattern === extension;
    },
  );
}

/** Evaluates a node against any configured name, path/glob or extension rule.
 * @param rule Typed rule input.
 * @param name Typed name input.
 * @param path Root-relative node or asset path used by this operation.
 * @returns boolean produced by the described calculation or render.
 */
export function matchesWorkspaceRule(
  rule: WorkspaceRule | undefined,
  name: string,
  path: string,
): boolean {
  const safeRule = rule ?? EMPTY_RULE;
  return (
    matchesName(name, safeRule.names) ||
    matchesPath(path, safeRule.paths) ||
    matchesExtension(name, safeRule.extensions)
  );
}

/** Selects the applicable architectural layer according to configured rule order and fallback policy.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @param name Typed name input.
 * @param type Typed type input.
 * @param path Root-relative node or asset path used by this operation.
 * @param parentLayer Typed parentLayer input; defaults to "".
 * @returns string produced by the described calculation or render.
 * @remarks Branches on type === "folder"; matchesWorkspaceRule(configuration.layerRules[layer], name, path); matchesName(name, rule.names) || matchesPath(path, rule.paths).
 */
export function resolveWorkspaceLayer(
  configuration: WorkspaceConfiguration,
  name: string,
  type: NodeType,
  path: string,
  parentLayer = "",
): string {
  const layers = Object.keys(configuration.layers);
  if (type === "folder") {
    for (const layer of layers) {
      if (matchesWorkspaceRule(configuration.layerRules[layer], name, path)) return layer;
    }
    return parentLayer;
  }
  for (const layer of layers) {
    const rule = configuration.layerRules[layer] ?? EMPTY_RULE;
    if (matchesName(name, rule.names) || matchesPath(path, rule.paths)) return layer;
  }
  if (parentLayer) return parentLayer;
  for (const layer of layers) {
    if (matchesExtension(name, configuration.layerRules[layer]?.extensions ?? [])) return layer;
  }
  return "";
}

/** Returns all content tags whose matching rules apply to the node.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @param name Typed name input.
 * @param path Root-relative node or asset path used by this operation.
 * @returns string[] produced by the described calculation or render.
 */
export function resolveWorkspaceContentTags(
  configuration: WorkspaceConfiguration,
  name: string,
  path: string,
): string[] {
  return Object.keys(configuration.contentTags).filter(
    /** Runs the Object.keys(configuration.contentTags).filter; produces matchesWorkspaceRule(configuration.contentTagRules[tag], name, path). Inputs: tag. Returns: boolean. */ (
      tag,
    ) => matchesWorkspaceRule(configuration.contentTagRules[tag], name, path),
  );
}

/** Clones and walks an owned tree to batch-apply architecture and content rules, returning the resulting tree and exact before/after change lists.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns WorkspaceRuleApplicationResult produced by the described calculation or render.
 */
export function applyWorkspaceRules(
  configuration: WorkspaceConfiguration,
  root: DirectoryNode,
): WorkspaceRuleApplicationResult {
  const completeConfiguration = withCompleteWorkspaceRules(configuration);
  const treeData = structuredClone(root);
  const layerChanges: WorkspaceLayerRuleChange[] = [];
  const contentTagChanges: WorkspaceContentTagRuleChange[] = [];

  /** Implements visit within core/Workspace/Workspace.configuration; delegates to resolveWorkspaceLayer, layerChanges.push, resolveWorkspaceContentTags, JSON.stringify, contentTagChanges.push.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @param parentLayer Typed parentLayer input; defaults to "".
   * @param isRoot Typed isRoot input; defaults to false.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !isRoot && nextLayer !== (node.layer ?? ""); JSON.stringify(previousTags) !== JSON.stringify(nextTags). Assignments: node.layer, node.contentTags.
   */
  const visit = (node: DirectoryNode, parentLayer = "", isRoot = false): void => {
    const nextLayer = isRoot
      ? (node.layer ?? "")
      : resolveWorkspaceLayer(completeConfiguration, node.name, node.type, node.path, parentLayer);
    if (!isRoot && nextLayer !== (node.layer ?? "")) {
      layerChanges.push({
        path: node.path,
        from: node.layer || "Unassigned",
        to: nextLayer || "Unassigned",
      });
      node.layer = nextLayer;
    }

    const previousTags = [...(node.contentTags ?? [])];
    const nextTags = resolveWorkspaceContentTags(completeConfiguration, node.name, node.path);
    if (JSON.stringify(previousTags) !== JSON.stringify(nextTags)) {
      contentTagChanges.push({ path: node.path, from: previousTags, to: [...nextTags] });
      node.contentTags = nextTags;
    }
    node.children?.forEach(
      /** Runs the node.children?.forEach; produces visit(child, node.layer || parentLayer). Inputs: child. Returns: void; effect only. */ (
        child,
      ) => visit(child, node.layer || parentLayer),
    );
  };

  visit(treeData, "", true);
  normalizeWorkspaceMetadata(completeConfiguration, treeData);
  return { treeData, layerChanges, contentTagChanges };
}

/** Repairs layer/tag references in an owned scanned tree when configuration no longer contains those labels.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @param root Workspace root or authorized directory captured by the caller.
 * @returns number produced by the described calculation or render.
 * @remarks Branches on !root.
 */
export function normalizeWorkspaceMetadata(
  configuration: WorkspaceConfiguration,
  root: DirectoryNode | null,
): number {
  if (!root) return 0;
  const layerNames = new Map(
    Object.keys(configuration.layers).map(
      /** Runs the Object.keys(configuration.layers).map; produces [name.toLowerCase(), name]. Inputs: name. Returns: [string, string]. */ (
        name,
      ) => [name.toLowerCase(), name],
    ),
  );
  const tagNames = new Map(
    Object.keys(configuration.contentTags).map(
      /** Runs the Object.keys(configuration.contentTags).map; produces [name.toLowerCase(), name]. Inputs: name. Returns: [string, string]. */ (
        name,
      ) => [name.toLowerCase(), name],
    ),
  );
  let changed = 0;

  /** Implements visit within core/Workspace/Workspace.configuration; delegates to layerNames.get, node.layer.toLowerCase, (node.contentTags ?? []) .map((tag) => tagNames.get(tag.toLowerCase())) .filter, (node.contentTags ?? []) .map, JSON.stringify.
   * @param node Current node view or owned working node; mutation occurs only where the function contract explicitly describes it.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on (node.layer ?? "") !== nextLayer; JSON.stringify(nextTags) !== JSON.stringify(node.contentTags ?? []). Assignments: changed, node.layer, node.contentTags.
   */
  const visit = (node: DirectoryNode): void => {
    const nextLayer = node.layer ? (layerNames.get(node.layer.toLowerCase()) ?? "") : "";
    if ((node.layer ?? "") !== nextLayer) changed += 1;
    node.layer = nextLayer;

    const nextTags = [
      ...new Set(
        (node.contentTags ?? [])
          .map(
            /** Runs the (node.contentTags ?? []) .map; produces tagNames.get(tag.toLowerCase()). Inputs: tag. Returns: string | undefined. */ (
              tag,
            ) => tagNames.get(tag.toLowerCase()),
          )
          .filter(
            /** Runs the (node.contentTags ?? []) .map((tag) => tagNames.get(tag.toLowerCase())) .filter; produces Boolean(tag). Inputs: tag. Returns: tag is string. */ (
              tag,
            ): tag is string => Boolean(tag),
          ),
      ),
    ];
    if (JSON.stringify(nextTags) !== JSON.stringify(node.contentTags ?? [])) changed += 1;
    node.contentTags = nextTags;
    node.children?.forEach(visit);
  };

  visit(root);
  return changed;
}

/** Selects the configured fallback architecture label used for missing or obsolete layer references.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns string produced by the described calculation or render.
 */
export function getWorkspaceFallbackLayer(configuration: WorkspaceConfiguration): string {
  return (
    ["Frontend", "Backend", "Config"].find(
      /** Runs the ["Frontend", "Backend", "Config"].find; produces name in configuration.layers. Inputs: name. Returns: boolean. */ (
        name,
      ) => name in configuration.layers,
    ) ??
    Object.keys(configuration.layers)[0] ??
    ""
  );
}

export type {
  WorkspaceContentTagRuleChange,
  WorkspaceLayerRuleChange,
  WorkspaceRuleApplicationResult,
} from "core/Workspace/Workspace.configuration.d";
