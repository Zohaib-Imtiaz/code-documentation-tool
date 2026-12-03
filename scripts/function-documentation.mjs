import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

/** Resolves the syntactic owner of a function's JSDoc without inheriting an enclosing function's comment. */
function ownerOf(node) {
  const parent = node.parent;
  if (
    (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
    (ts.isVariableDeclaration(parent) ||
      ts.isPropertyAssignment(parent) ||
      ts.isPropertyDeclaration(parent))
  ) {
    return ts.isVariableDeclaration(parent) && parent.parent.declarations.length === 1
      ? parent.parent.parent
      : parent;
  }
  return node;
}

/** Reads only a JSDoc block immediately before this function/owning declaration, including inline callbacks. */
function documentationOf(node, source) {
  const start = ownerOf(node).getStart(source);
  const prefix = source.text.slice(0, start).trimEnd();
  if (!prefix.endsWith("*/")) return "";
  const commentStart = prefix.lastIndexOf("/**");
  if (commentStart < 0 || prefix.indexOf("*/", commentStart) !== prefix.length - 2) return "";
  return prefix
    .slice(commentStart + 3, -2)
    .replace(/^\s*\* ?/gm, "")
    .trim();
}

/** Inventories every authored implementation function, method, constructor and callback in src; declarations/external libraries have no implementation bodies. */
export function auditFunctionDocumentation(root = process.cwd()) {
  const records = [],
    errors = [];
  const sourceRoot = path.join(root, "src");
  for (const relative of fs
    .readdirSync(sourceRoot, { recursive: true })
    .filter((value) => /\.tsx?$/.test(value) && !value.endsWith(".d.ts"))
    .sort()) {
    const filename = path.join(sourceRoot, relative),
      text = fs.readFileSync(filename, "utf8");
    const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true);
    let ordinal = 0;
    function visit(node) {
      if (ts.isFunctionLike(node) && node.body) {
        ordinal++;
        const parent = node.parent;
        const name = ts.isConstructorDeclaration(node)
          ? "constructor"
          : (node.name?.getText(source) ??
            (ts.isVariableDeclaration(parent) ||
            ts.isPropertyAssignment(parent) ||
            ts.isPropertyDeclaration(parent)
              ? parent.name.getText(source)
              : `callback ${ordinal}`));
        const doc = documentationOf(node, source);
        const position = source.getLineAndCharacterOfPosition(node.getStart(source));
        const file = `src/${relative.split(path.sep).join("/")}`;
        if (doc.length < 40)
          errors.push(`${file}:${position.line + 1} ${name}: missing function contract`);
        if (!/@returns\b|Returns:/.test(doc))
          errors.push(`${file}:${position.line + 1} ${name}: missing result/effect contract`);
        if (node.parameters.length && !/@param\b|Inputs:/.test(doc))
          errors.push(`${file}:${position.line + 1} ${name}: missing parameter contract`);
        records.push({
          file,
          ordinal,
          name,
          line: position.line + 1,
          kind: ts.SyntaxKind[node.kind],
          parameters: node.parameters.map((parameter) => parameter.name.getText(source)),
          documentation: doc,
        });
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return {
    functionCount: records.length,
    documentedCount: records.filter((record) => record.documentation.length >= 40).length,
    fileCount: new Set(records.map((record) => record.file)).size,
    errors,
    records,
  };
}
