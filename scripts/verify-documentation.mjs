import { auditFunctionDocumentation } from "./function-documentation.mjs";

const result = auditFunctionDocumentation();
if (result.errors.length) {
  process.stderr.write(`${result.errors.join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(
    `Function documentation verified: ${result.documentedCount}/${result.functionCount} implementation functions in ${result.fileCount} source files.\n`,
  );
}
