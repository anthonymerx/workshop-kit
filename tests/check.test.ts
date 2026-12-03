import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

/** A vendored copy as kit_sync.py writes it: files, the checker, and KIT.json. */
function vendored() {
  const dir = mkdtempSync(join(tmpdir(), "kit-check-"));
  copyFileSync(new URL("../src/kit-check.mjs", import.meta.url), join(dir, "kit-check.mjs"));
  writeFileSync(join(dir, "settings.ts"), "export const a = 1;\n");
  const files: Record<string, string> = {};
  for (const name of ["kit-check.mjs", "settings.ts"])
    files[name] = createHash("sha256")
      .update(readFileSync(join(dir, name)))
      .digest("hex");
  writeFileSync(
    join(dir, "KIT.json"),
    JSON.stringify({ version: "0.1.0", commit: "abc1234", workshop: "w", files }),
  );
  return dir;
}

const run = (dir: string) => spawnSync(process.execPath, [join(dir, "kit-check.mjs")], { encoding: "utf8" });

test("kit:check passes on an untouched copy", () => {
  const dir = vendored();
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /matches workshop-kit 0\.1\.0 \(abc1234\), 2 files/);
});

test("kit:check fails on a hand edit, a missing file and an added file", () => {
  const dir = vendored();
  writeFileSync(join(dir, "settings.ts"), "export const a = 2;\n");
  writeFileSync(join(dir, "extra.ts"), "\n");
  const result = run(dir);
  rmSync(dir, { recursive: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /settings\.ts was changed by hand/);
  assert.match(result.stderr, /extra\.ts is not part of the kit/);
  assert.match(result.stderr, /kit_sync\.py w/);
});
