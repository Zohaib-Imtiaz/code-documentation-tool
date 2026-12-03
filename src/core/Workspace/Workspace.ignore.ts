import type { WorkspaceIgnoreRule } from "core/Workspace/Workspace.ignore.d";

/** Escapes literal characters before constructing a pattern RegExp.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 */
function escapeExpression(value: string): string {
  return value.replace(/[.+^${}()|[\]\\]/g, "\\$&");
}

/** Compiles supported gitignore/exclusion glob syntax into a path matcher.
 * @param pattern Typed pattern input.
 * @param anchored Typed anchored input.
 * @param directoryOnly Typed directoryOnly input.
 * @returns RegExp produced by the described calculation or render.
 * @remarks Branches on character === "*" && pattern[index + 1] === "*"; character === "*"; character === "?". Assignments: index, expression.
 */
function compilePattern(pattern: string, anchored: boolean, directoryOnly: boolean): RegExp {
  let expression = "";
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];
    if (character === "*" && pattern[index + 1] === "*") {
      expression += ".*";
      index += 1;
    } else if (character === "*") expression += "[^/]*";
    else if (character === "?") expression += "[^/]";
    else expression += escapeExpression(character);
  }
  const prefix = anchored || pattern.includes("/") ? "^" : "(?:^|/)";
  const suffix = directoryOnly ? "(?:/.*)?$" : "$";
  return new RegExp(`${prefix}${expression}${suffix}`);
}

/** Parses exclude/gitignore lines into ordered matchers, preserving negation and directory-specific behavior.
 * @param text Typed text input.
 * @returns WorkspaceIgnoreRule[] produced by the described calculation or render.
 */
export function parseWorkspaceIgnoreRules(text: string): WorkspaceIgnoreRule[] {
  return text.split(/\r?\n/).flatMap(
    /** Runs the text.split(/\r?\n/).flatMap callback; produces [] or [{ source: rawLine, negative, directoryOnly, anchored, matcher: compilePattern(line, anchored, directoryOnly) }]. Inputs: rawLine. Returns: { source: string; negative: boolean; directoryOnly: boolean; anchored: boolean; matcher: RegExp; }[]. Guards: !line || line.startsWith("#"); negative; !line. Updates: line. */ (
      rawLine,
    ) => {
      let line = rawLine.trim();
      if (!line || line.startsWith("#")) return [];
      const negative = line.startsWith("!");
      if (negative) line = line.slice(1);
      if (!line) return [];
      const anchored = line.startsWith("/");
      if (anchored) line = line.slice(1);
      const directoryOnly = line.endsWith("/");
      if (directoryOnly) line = line.slice(0, -1);
      if (!line) return [];
      return [
        {
          source: rawLine,
          negative,
          directoryOnly,
          anchored,
          matcher: compilePattern(line, anchored, directoryOnly),
        },
      ];
    },
  );
}

/** Combines explicit workspace exclusions and optional gitignore content into ordered scan rules.
 * @param excludes Typed excludes input.
 * @param gitignore Typed gitignore input; defaults to "".
 * @returns WorkspaceIgnoreRule[] produced by the described calculation or render.
 */
export function buildWorkspaceIgnoreRules(excludes: string, gitignore = ""): WorkspaceIgnoreRule[] {
  const explicit = excludes
    .split(",")
    .map(
      /** Runs the excludes.split(",").map; produces entry.trim(). Inputs: entry. Returns: string. */ (
        entry,
      ) => entry.trim(),
    )
    .filter(Boolean)
    .join("\n");
  return parseWorkspaceIgnoreRules([explicit, gitignore].filter(Boolean).join("\n"));
}

/** Applies ordered ignore and negation rules to a relative path and node kind.
 * @param relativePath Typed relativePath input.
 * @param isDirectory Typed isDirectory input.
 * @param rules Typed rules input.
 * @returns boolean produced by the described calculation or render.
 * @remarks Branches on rule.directoryOnly && !isDirectory && !normalizedPath.includes("/"); rule.matcher.test(normalizedPath). Assignments: ignored.
 */
export function isWorkspacePathIgnored(
  relativePath: string,
  isDirectory: boolean,
  rules: readonly WorkspaceIgnoreRule[],
): boolean {
  const normalizedPath = relativePath.replaceAll("\\", "/").replace(/^\/+/, "");
  let ignored = false;
  for (const rule of rules) {
    if (rule.directoryOnly && !isDirectory && !normalizedPath.includes("/")) continue;
    if (rule.matcher.test(normalizedPath)) ignored = !rule.negative;
  }
  return ignored;
}

export type { WorkspaceIgnoreRule } from "core/Workspace/Workspace.ignore.d";
