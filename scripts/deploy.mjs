#!/usr/bin/env node
// -----------Usage: pnpm run deploy "your commit message"---------------
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = (cmd, args) =>
    execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
const capture = (cmd, args) =>
    execFileSync(cmd, args, { cwd: root, encoding: "utf8" });

const msg =
    process.argv[2] ||
    "prototypes: update " +
        new Date().toISOString().slice(0, 16).replace("T", " ");

// 1. regenerate the manifest
run(process.execPath, ["scripts/build-manifest.mjs"]);

// 2. stage everything (adds AND deletions; node_modules is gitignored so it's skipped)
run("git", ["add", "-A"]);

// 3. skip commit/push if nothing actually changed
const status = capture("git", ["status", "--porcelain"]);
if (!status.trim()) {
    console.log("Nothing to deploy.");
    process.exit(0);
}

// 4. commit + push (push triggers Vercel's auto-redeploy)
run("git", ["commit", "-m", msg]);
run("git", ["push"]);
console.log("Deployed.");
