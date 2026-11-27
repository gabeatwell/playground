#!/usr/bin/env node
// Usage: node scripts/new.mjs my-prototype-name
// Creates prototypes/<name>/index.html from template/index.html
// and adds an entry at the top of prototypes.js.

import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const slug = process.argv[2];

if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    console.error("Usage: node scripts/new.mjs my-prototype-name");
    console.error("Use lowercase letters, numbers and dashes only.");
    process.exit(1);
}

const dir = path.join(root, "prototypes", slug);
const exists = await access(dir).then(
    () => true,
    () => false,
);
if (exists) {
    console.error(`prototypes/${slug} already exists.`);
    process.exit(1);
}

const registryPath = path.join(root, "prototypes.js");
const registry = await readFile(registryPath, "utf8");
const marker = "window.PROTOTYPES = [\n";
if (!registry.includes(marker)) {
    console.error(
        'Could not find "window.PROTOTYPES = [" in prototypes.js. Add the entry by hand.',
    );
    process.exit(1);
}

const title = slug
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
const date = new Date().toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
});

const template = await readFile(
    path.join(root, "template", "index.html"),
    "utf8",
);
await mkdir(dir, { recursive: true });
const iso = new Date().toISOString().slice(0, 10);
await writeFile(
    path.join(dir, "index.html"),
    template.replaceAll("{{title}}", title).replaceAll("{{date}}", iso),
);

const entry =
    `  {\n` +
    `    slug: '${slug}',\n` +
    `    title: '${title}',\n` +
    `    description: 'Describe what this does in one line.',\n` +
    `    tags: ['CSS'],\n` +
    `    date: '${date}'\n` +
    `  },\n`;
await writeFile(registryPath, registry.replace(marker, marker + entry));

console.log(`Created prototypes/${slug}/index.html`);
console.log(
    "Next: edit the description and tags in prototypes.js, then build your idea.",
);
