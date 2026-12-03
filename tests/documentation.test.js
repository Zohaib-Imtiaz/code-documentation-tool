import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { auditFunctionDocumentation } from "../scripts/function-documentation.mjs";

test("every authored source function, method, constructor and inline callback has its own parameter/result contract", () => {
  const report = auditFunctionDocumentation();
  assert.deepEqual(report.errors, []);
  assert.equal(report.documentedCount, report.functionCount);
  assert.ok(report.fileCount > 0);
});

test("documentation coverage never inherits an enclosing function comment for an undocumented callback", () => {
  const root = fs.mkdtempSync(path.join(process.cwd(), ".documentation-fixture-"));
  try {
    fs.mkdirSync(path.join(root, "src"));
    fs.writeFileSync(
      path.join(root, "src", "example.ts"),
      "/** Performs the outer operation with its own documented behavior.\n * @param values Ordered numeric values.\n * @returns Their mapped values.\n */\nexport function outer(values: number[]) { return values.map(value => value + 1); }",
    );
    const result = auditFunctionDocumentation(root);
    assert.equal(result.functionCount, 2);
    assert.equal(result.documentedCount, 1);
    assert.ok(
      result.errors.some(
        (error) => error.includes("callback") && error.includes("missing function contract"),
      ),
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
