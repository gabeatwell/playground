import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const run = (cmd: string, args: string[]): void => {
    execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
};

// Windows can only launch pnpm through cmd.exe (it's a .cmd shim). Passing args
// together with shell:true triggers DEP0190, so hand cmd.exe one command string.
const runPnpm = (args: string[]): void => {
    if (process.platform === "win32") {
        execFileSync(
            process.env.ComSpec ?? "cmd.exe",
            ["/d", "/s", "/c", ["pnpm", ...args].join(" ")],
            { cwd: root, stdio: "inherit" },
        );
    } else {
        run("pnpm", args);
    }
};

const capture = (cmd: string, args: string[]): string =>
    execFileSync(cmd, args, { cwd: root, encoding: "utf8" });

const msg =
    process.argv[2] ||
    "prototypes: update " +
        new Date().toISOString().slice(0, 16).replace("T", " ");

// 1. regenerate the manifest, typecheck, compile and bundle
runPnpm(["run", "manifest"]);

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
