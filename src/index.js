"use strict";
const fs = require("node:fs");
const path = require("node:path");
const CRON_LINE = /^(\s*-\s*cron\s*:\s*)(["']?)([^"'\r\n]+)\2(\s*(?:#.*)?)$/;

function fail(message) {
  process.stdout.write(`::error::${message.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")}\n`);
  process.exitCode = 1;
}
function getInput(name, defaultValue = "") {
  return (process.env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`] || defaultValue).trim();
}
function workflowPathFromRef(workflowRef) {
  const marker = "/.github/workflows/";
  const markerIndex = workflowRef.indexOf(marker);
  if (markerIndex < 0) throw new Error("Could not derive a workflow path from GITHUB_WORKFLOW_REF; set the file input explicitly.");
  const relative = workflowRef.slice(markerIndex + 1).split("@")[0];
  if (!relative) throw new Error("GITHUB_WORKFLOW_REF does not contain a workflow filename.");
  return relative;
}
function resolveSafeFile(input, workspace) {
  if (!workspace) throw new Error("GITHUB_WORKSPACE is not set.");
  const workspaceReal = fs.realpathSync(workspace);
  const candidateReal = fs.realpathSync(path.resolve(workspaceReal, input));
  const relative = path.relative(workspaceReal, candidateReal);
  if (relative.startsWith("..") || path.isAbsolute(relative)) throw new Error("The workflow file must be inside GITHUB_WORKSPACE.");
  if (!/\.ya?ml$/i.test(candidateReal)) throw new Error("The file input must point to a .yml or .yaml file.");
  return candidateReal;
}
function parseIndex(value) {
  if (!/^\d+$/.test(value)) throw new Error("whichCron must be a non-negative integer.");
  return Number(value);
}
function parseRandomization(value) {
  const fields = value.toLowerCase().split(/\s+/);
  if (fields.length !== 5 || fields.some((field) => field !== "y" && field !== "n")) throw new Error('whatToRandomize must contain exactly five values, each "y" or "n".');
  return fields;
}
function randomInteger(min, max, random = Math.random) {
  return Math.floor(random() * (max - min + 1)) + min;
}
function randomizeCron(expression, mask, random = Math.random) {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) throw new Error("The selected cron expression must contain exactly five fields.");
  const ranges = [[0, 59], [0, 23], [1, 28], [1, 12], [0, 6]];
  return fields.map((field, index) => mask[index] === "y" ? String(randomInteger(...ranges[index], random)) : field).join(" ");
}
function updateCron(content, selectedIndex, mask, random = Math.random) {
  let currentIndex = 0;
  let found = false;
  const updated = content.split(/(\r?\n)/).map((part) => {
    if (part === "\n" || part === "\r\n") return part;
    const match = part.match(CRON_LINE);
    if (!match || currentIndex++ !== selectedIndex) return part;
    found = true;
    const quote = match[2] || '"';
    return `${match[1]}${quote}${randomizeCron(match[3], mask, random)}${quote}${match[4]}`;
  }).join("");
  if (!found) throw new Error(`Cron entry ${selectedIndex} was not found.`);
  return updated;
}
function run() {
  try {
    const index = parseIndex(getInput("whichCron", "0"));
    const mask = parseRandomization(getInput("whatToRandomize"));
    const fileInput = getInput("file") || workflowPathFromRef(process.env.GITHUB_WORKFLOW_REF || "");
    const file = resolveSafeFile(fileInput, process.env.GITHUB_WORKSPACE);
    const updated = updateCron(fs.readFileSync(file, "utf8"), index, mask);
    fs.writeFileSync(file, updated, { encoding: "utf8", mode: fs.statSync(file).mode });
    process.stdout.write(`Updated cron entry ${index} in ${path.relative(fs.realpathSync(process.env.GITHUB_WORKSPACE), file)}.\n`);
  } catch (error) { fail(error instanceof Error ? error.message : String(error)); }
}
if (require.main === module) run();
module.exports = { parseIndex, parseRandomization, randomizeCron, resolveSafeFile, updateCron, workflowPathFromRef, run };
