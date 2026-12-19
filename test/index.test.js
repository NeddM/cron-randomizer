"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { parseIndex, parseRandomization, randomizeCron, resolveSafeFile, updateCron, workflowPathFromRef } = require("../src/index.js");

test("validates inputs strictly", () => {
  assert.equal(parseIndex("0"), 0);
  assert.throws(() => parseIndex("1x"), /non-negative integer/);
  assert.deepEqual(parseRandomization("y N n Y n"), ["y", "n", "n", "y", "n"]);
  assert.throws(() => parseRandomization("y n"), /exactly five/);
});
test("uses valid cron ranges, including one-based calendar fields", () => {
  assert.equal(randomizeCron("* * * * *", ["y", "y", "y", "y", "y"], () => 0), "0 0 1 1 0");
  assert.equal(randomizeCron("* * * * *", ["y", "y", "y", "y", "y"], () => 0.999999), "59 23 28 12 6");
});
test("updates only the selected cron and preserves comments and line endings", () => {
  const input = "on:\r\n  schedule:\r\n    - cron: '1 2 * * *' # first\r\n    - cron: 3 4 * * 1\r\n";
  const output = updateCron(input, 1, ["y", "n", "n", "n", "n"], () => 0);
  assert.equal(output, "on:\r\n  schedule:\r\n    - cron: '1 2 * * *' # first\r\n    - cron: \"0 4 * * 1\"\r\n");
  assert.throws(() => updateCron(input, 2, ["n", "n", "n", "n", "n"]), /not found/);
});
test("derives workflow paths and blocks traversal through symlinks", (t) => {
  assert.equal(workflowPathFromRef("owner/repo/.github/workflows/nightly.yml@refs/heads/main"), ".github/workflows/nightly.yml");
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "cron-randomizer-"));
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }));
  const workflow = path.join(workspace, "workflow.yml");
  fs.writeFileSync(workflow, "on: {}\n");
  assert.equal(resolveSafeFile("workflow.yml", workspace), fs.realpathSync(workflow));
  const outside = path.join(os.tmpdir(), `outside-${path.basename(workspace)}.yml`);
  fs.writeFileSync(outside, "on: {}\n");
  t.after(() => fs.rmSync(outside, { force: true }));
  fs.symlinkSync(outside, path.join(workspace, "link.yml"));
  assert.throws(() => resolveSafeFile("link.yml", workspace), /inside GITHUB_WORKSPACE/);
});
