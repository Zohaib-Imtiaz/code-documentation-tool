import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const packagePath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));

const required = [
  ["react", pkg.dependencies?.react],
  ["react-dom", pkg.dependencies?.["react-dom"]],
  ["@types/react", pkg.devDependencies?.["@types/react"]],
  ["@types/react-dom", pkg.devDependencies?.["@types/react-dom"]],
  ["typescript", pkg.devDependencies?.typescript],
];

const missingDeclarations = required.filter(([, range]) => !range);
if (missingDeclarations.length) {
  console.error("Missing React/TypeScript dependency declarations in package.json:");
  for (const [name] of missingDeclarations) console.error(`  - ${name}`);
  process.exit(1);
}

const missingInstall = required
  .filter(([name]) => !fs.existsSync(path.join(root, "node_modules", ...name.split("/"))))
  .map(([name]) => name);

if (missingInstall.length) {
  console.error("Required React/TypeScript packages are declared but not installed:");
  for (const name of missingInstall) console.error(`  - ${name}`);
  console.error("Run `npm install` from the project root, then rerun `npm run typecheck`.");
  process.exit(1);
}
