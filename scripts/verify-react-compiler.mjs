import fs from "node:fs";
import path from "node:path";
import { transformSync } from "@babel/core";
import ts from "typescript";

const compilerOptions = JSON.parse(fs.readFileSync("react-compiler.config.json", "utf8"));
const candidates = fs
  .readdirSync("src", { recursive: true })
  .filter((filename) => String(filename).endsWith(".tsx"));
const successes = [];
for (const filename of candidates) {
  const sourcePath = path.join("src", String(filename));
  const text = fs.readFileSync(sourcePath, "utf8");
  const source = ts.createSourceFile(sourcePath, text, ts.ScriptTarget.Latest, true);
  const names = [];
  function visit(node) {
    if (
      ts.isFunctionDeclaration(node) &&
      node.body?.statements.some(
        (statement) =>
          ts.isExpressionStatement(statement) &&
          ts.isStringLiteral(statement.expression) &&
          statement.expression.text === "use memo",
      )
    ) {
      names.push(node.name?.text ?? "default");
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!names.length) continue;
  const events = [];
  const result = transformSync(text, {
    filename: sourcePath,
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ["typescript", "jsx"] },
    plugins: [
      [
        "babel-plugin-react-compiler",
        {
          ...compilerOptions,
          logger: { logEvent: (_filename, event) => events.push(event) },
        },
      ],
    ],
  });
  const compiled = events
    .filter((event) => event.kind === "CompileSuccess")
    .map((event) => event.fnName);
  const errors = events.filter(
    (event) => event.kind === "CompileError" || event.kind === "CompileDiagnostic",
  );
  if (
    errors.length ||
    names.some((name) => !compiled.includes(name)) ||
    !result?.code?.includes("react/compiler-runtime")
  ) {
    throw new Error(
      `React Compiler did not compile every annotated function in ${sourcePath}: ${JSON.stringify(events)}`,
    );
  }
  successes.push(...names);
}
if (!successes.length) throw new Error("No verified React Compiler annotations found");
process.stdout.write(
  `React Compiler verified ${successes.length} annotated components: ${successes.sort().join(", ")}.\n`,
);
