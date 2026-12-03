/** Normalizes icon asset separators and relative prefixes for portable lookup.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !path; drive; absolute. Assignments: path.
 */
export function normalizeIconPath(value: string): string {
  let path = value.trim().replaceAll("\\", "/").split("#", 1)[0].split("?", 1)[0];
  if (!path) return "";
  const absolute = path.startsWith("/");
  const drive = /^[A-Za-z]:\//.test(path) ? path.slice(0, 3) : "";
  if (drive) path = path.slice(3);
  else if (absolute) path = path.slice(1);
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (parts.length && parts.at(-1) !== "..") parts.pop();
      else if (!absolute && !drive) parts.push("..");
    } else parts.push(part);
  }
  return `${drive || (absolute ? "/" : "")}${parts.join("/")}`;
}

/** Extracts an icon source from accepted string or source-object representations.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string produced by the described calculation or render.
 */
export function extractIconSource(value: string): string {
  const match = value.match(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i);
  return match?.[1] ?? value.trim();
}

/** Recognizes supported image paths or image URLs used by the workspace icon renderer.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns boolean produced by the described calculation or render.
 */
export function isImagePath(value: string): boolean {
  return /\.(?:png|jpe?g|svg|webp|gif|ico)$/i.test(
    extractIconSource(value).split("#", 1)[0].split("?", 1)[0],
  );
}

/** Produces compatible local lookup candidates without requiring the original machine’s absolute asset paths.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns string[] produced by the described calculation or render.
 * @remarks Branches on !source || /^(?:https?:|data:|blob:|file:)/i.test(source); iconIndex >= 0 && iconIndex < segments.length - 1; normalized.startsWith("../").
 */
export function iconAssetCandidates(value: string): string[] {
  const source = extractIconSource(value).replaceAll("\\", "/").trim();
  if (!source || /^(?:https?:|data:|blob:|file:)/i.test(source)) return [];
  const normalized = source.replace(/^\.\/+/, "");
  const segments = normalized.split("/").filter(Boolean);
  const candidates = new Set<string>([normalized]);
  const iconIndex = segments.findLastIndex(
    /** Runs the segments.findLastIndex callback; produces ["icons", ".icons"].includes(segment.toLowerCase()). Inputs: segment. Returns: boolean. */ (
      segment,
    ) => ["icons", ".icons"].includes(segment.toLowerCase()),
  );
  if (iconIndex >= 0 && iconIndex < segments.length - 1) {
    const path = segments.slice(iconIndex + 1).join("/");
    candidates.add(path);
    candidates.add(`icons/${path}`);
  }
  if (normalized.startsWith("../")) candidates.add(normalized.replace(/^\.\.\//, ""));
  return [...candidates].filter(Boolean);
}
