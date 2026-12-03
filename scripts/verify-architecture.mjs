import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const portable = (value) => value.split(path.sep).join("/");
const hasExport = (node) =>
  node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);

function entries(directory, result = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    result.push({ filename, directory: entry.isDirectory() });
    if (entry.isDirectory()) entries(filename, result);
  }
  return result;
}

function dependencies(source) {
  const result = [];
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const clause = ts.isImportDeclaration(node) ? node.importClause : node;
      const bindings = ts.isImportDeclaration(node) ? clause?.namedBindings : node.exportClause;
      const elements =
        bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
          ? bindings.elements
          : null;
      const typeOnly = Boolean(
        clause?.isTypeOnly ||
        (elements?.length && elements.every((element) => element.isTypeOnly) && !clause?.name),
      );
      result.push({ specifier: node.moduleSpecifier.text, typeOnly });
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      result.push({ specifier: node.arguments[0].text, typeOnly: false });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return result;
}

export function auditArchitecture(root = process.cwd()) {
  root = path.resolve(root);
  const sourceRoot = path.join(root, "src");
  const allEntries = entries(sourceRoot);
  const errors = [];
  const caseMap = new Map();
  for (const entry of allEntries) {
    const relative = portable(path.relative(root, entry.filename));
    const folded = relative.toLowerCase();
    const existing = caseMap.get(folded);
    if (existing && existing !== relative)
      errors.push(`Casing collision: ${existing} and ${relative}`);
    caseMap.set(folded, relative);
    if (!entry.directory && /^index\./i.test(path.basename(entry.filename)))
      errors.push(`Index file: ${relative}`);
  }

  const configFile = ts.readConfigFile(path.join(root, "tsconfig.json"), ts.sys.readFile);
  if (configFile.error)
    throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, "\n"));
  const config = ts.parseJsonConfigFileContent(configFile.config, ts.sys, root);
  const paths = config.options.paths ?? {};
  for (const entry of fs.readdirSync(sourceRoot, { withFileTypes: true })) {
    if (entry.isDirectory() && paths[`${entry.name}/*`]?.[0] !== `src/${entry.name}/*`)
      errors.push(`Missing folder alias: ${entry.name}`);
  }

  const sources = new Map();
  const graph = new Map();
  for (const entry of allEntries) {
    if (entry.directory || !/\.tsx?$/.test(entry.filename)) continue;
    const relative = portable(path.relative(root, entry.filename));
    const text = fs.readFileSync(entry.filename, "utf8");
    if (text.trimEnd().split(/\r?\n/).length >= 500)
      errors.push(`Source reaches 500 lines: ${relative}`);
    const source = ts.createSourceFile(entry.filename, text, ts.ScriptTarget.Latest, true);
    sources.set(relative, source);
    if (!entry.filename.endsWith(".d.ts")) {
      for (const statement of source.statements) {
        if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement))
          errors.push(`Move contract to a companion .d.ts: ${relative}:${statement.name.text}`);
      }
    }
    if (/^src\/components\/[^/]+\/[^/]+\.tsx$/.test(relative)) {
      const stem = entry.filename.slice(0, -4);
      for (const suffix of [".d.ts", ".module.css"])
        if (!fs.existsSync(stem + suffix))
          errors.push(
            `Missing component companion: ${portable(path.relative(root, stem + suffix))}`,
          );
    }
    const edges = [];
    for (const dependency of dependencies(source)) {
      if (/^(?:\.\.?\/|@\/)/.test(dependency.specifier))
        errors.push(`Use a folder alias: ${relative} -> ${dependency.specifier}`);
      const resolved = ts.resolveModuleName(
        dependency.specifier,
        entry.filename,
        config.options,
        ts.sys,
      ).resolvedModule;
      const alias = dependency.specifier.split("/")[0];
      const aliasPattern = paths[`${alias}/*`]?.[0];
      const assetSpecifier = dependency.specifier.replace(/\?(?:url|raw|inline|no-inline)$/, "");
      const assetPath = aliasPattern?.replace("*", assetSpecifier.slice(alias.length + 1));
      const knownAsset =
        /\.(?:css|svg|png|jpg|webp|json)$/.test(assetSpecifier) &&
        assetPath &&
        fs.existsSync(path.join(root, assetPath));
      if (!resolved && paths[`${alias}/*`] && !knownAsset)
        errors.push(
          `Unresolved or incorrectly cased source import: ${relative} -> ${dependency.specifier}`,
        );
      if (aliasPattern) {
        const requested = aliasPattern.replace("*", assetSpecifier.slice(alias.length + 1));
        for (const suffix of ["", ".ts", ".tsx", ".d.ts"]) {
          const candidate = requested + suffix;
          const canonical = caseMap.get(candidate.toLowerCase());
          if (canonical && canonical !== candidate)
            errors.push(`Import casing mismatch: ${relative} -> ${candidate}; actual ${canonical}`);
        }
      }
      let target = null;
      if (resolved && !resolved.isExternalLibraryImport) {
        target = portable(path.relative(root, resolved.resolvedFileName));
        const canonical = caseMap.get(target.toLowerCase());
        if (canonical && canonical !== target)
          errors.push(`Import casing mismatch: ${relative} -> ${target}; actual ${canonical}`);
        if (target.endsWith(".d.ts") && !dependency.typeOnly)
          errors.push(
            `Declaration import must be type-only: ${relative} -> ${dependency.specifier}`,
          );
      }
      edges.push({ ...dependency, target });
    }
    graph.set(relative, edges);
  }

  const neutralRoots = [...sources.keys()].filter(
    (filename) =>
      !filename.endsWith(".d.ts") &&
      /^src\/(?:core|defaults|runtime|filesystem|user|workers)\//.test(filename),
  );
  for (const store of ["src/state/application-store.ts", "src/state/background-task-store.ts"])
    if (sources.has(store)) neutralRoots.push(store);
  for (const start of neutralRoots) {
    const visited = new Set();
    function visit(filename, chain) {
      if (visited.has(filename)) return;
      visited.add(filename);
      for (const edge of graph.get(filename) ?? []) {
        if (edge.typeOnly) continue;
        const forbidden =
          /^(?:react|react-dom)(?:\/|$)/.test(edge.specifier) ||
          /^src\/(?:components|features|playground|app)\//.test(edge.target ?? "") ||
          edge.target === "src/state/react-store.ts";
        if (forbidden)
          errors.push(`React boundary: ${[...chain, filename, edge.specifier].join(" -> ")}`);
        else if (edge.target) visit(edge.target, [...chain, filename]);
      }
    }
    visit(start, []);
  }

  const adapter = sources.get("src/state/react-store.ts");
  if (adapter) {
    for (const statement of adapter.statements) {
      if (
        ts.isExportDeclaration(statement) ||
        (hasExport(statement) &&
          (!ts.isFunctionDeclaration(statement) ||
            !/^useApplication/.test(statement.name?.text ?? "")))
      ) {
        errors.push("React store adapter may export subscription hooks only");
      }
    }
  }
  return {
    errors: [...new Set(errors)],
    sourceCount: sources.size,
    neutralRootCount: neutralRoots.length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const result = auditArchitecture();
  if (result.errors.length) {
    process.stderr.write(`${result.errors.join("\n")}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write(
      `Architecture verified: ${result.sourceCount} typed files; ${result.neutralRootCount} framework-neutral roots and their dependencies.\n`,
    );
  }
}
