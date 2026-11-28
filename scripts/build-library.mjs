#!/usr/bin/env node
// Validates attributes/ and packs/, then writes library.js (for index.html, works from file://)
// and library.json (for other consumers). Zero dependencies.
//   node scripts/build-library.mjs          build
//   node scripts/build-library.mjs --check  fail if outputs are stale (CI)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

const attrSchema = JSON.parse(fs.readFileSync(path.join(ROOT, "schema/attribute.schema.json"), "utf8"));
const packSchema = JSON.parse(fs.readFileSync(path.join(ROOT, "schema/pack.schema.json"), "utf8"));

// Minimal validator for the subset of JSON Schema used in schema/*.json
function validate(obj, schema, where) {
  for (const k of schema.required || []) if (!(k in obj)) err(where, `missing "${k}"`);
  for (const [k, v] of Object.entries(obj)) {
    const p = schema.properties[k];
    if (!p) { if (schema.additionalProperties === false) err(where, `unknown field "${k}"`); continue; }
    if (p.enum && !p.enum.includes(v)) err(where, `"${k}" must be one of: ${p.enum.join(", ")}`);
    if (p.type === "string" && typeof v !== "string") err(where, `"${k}" must be a string`);
    if (p.type === "array" && !Array.isArray(v)) err(where, `"${k}" must be an array`);
    if (typeof v === "string") {
      if (p.pattern && !new RegExp(p.pattern).test(v)) err(where, `"${k}" does not match ${p.pattern}`);
      if (p.minLength && v.length < p.minLength) err(where, `"${k}" is shorter than ${p.minLength}`);
      if (p.maxLength && v.length > p.maxLength) err(where, `"${k}" is longer than ${p.maxLength}`);
    }
    if (Array.isArray(v) && p.minItems && v.length < p.minItems) err(where, `"${k}" needs at least ${p.minItems} item(s)`);
  }
}
const slug = c => c.toLowerCase().replace(/&/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const rel = p => path.relative(ROOT, p);

// --- attributes/<category-slug>/<id>/{metadata.json,script.zsh} ---
const attributes = [];
const attrDir = path.join(ROOT, "attributes");
for (const catDir of fs.readdirSync(attrDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()) {
  for (const id of fs.readdirSync(path.join(attrDir, catDir), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort()) {
    const dir = path.join(attrDir, catDir, id);
    const metaPath = path.join(dir, "metadata.json"), scriptPath = path.join(dir, "script.zsh");
    if (!fs.existsSync(metaPath)) { err(rel(dir), "missing metadata.json"); continue; }
    if (!fs.existsSync(scriptPath)) { err(rel(dir), "missing script.zsh"); continue; }
    let meta;
    try { meta = JSON.parse(fs.readFileSync(metaPath, "utf8")); } catch (e) { err(rel(metaPath), "invalid JSON: " + e.message); continue; }
    validate(meta, attrSchema, rel(metaPath));
    if (meta.id !== id) err(rel(metaPath), `id "${meta.id}" must equal folder name "${id}"`);
    if (meta.category && slug(meta.category) !== catDir) err(rel(metaPath), `category "${meta.category}" belongs in attributes/${slug(meta.category)}/`);
    const script = fs.readFileSync(scriptPath, "utf8");
    if (!/^#!\/bin\/(zsh|bash|sh)\n/.test(script)) err(rel(scriptPath), "must start with #!/bin/zsh, #!/bin/bash or #!/bin/sh");
    if (meta.dataType === "integer" && !/^-?\d+$/.test(meta.exampleOutput)) err(rel(metaPath), "integer attribute needs an integer exampleOutput");
    if (meta.dataType === "date" && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(meta.exampleOutput)) err(rel(metaPath), "date attribute needs ISO 8601 exampleOutput (YYYY-MM-DDTHH:MM:SSZ)");
    if (Array.isArray(meta.changelog)) {
      if (meta.changelog[0]?.version !== meta.version) err(rel(metaPath), `changelog[0].version must equal version ${meta.version}`);
      meta.changelog.forEach((c, i) => { if (!c.version || !c.date || !c.changes) err(rel(metaPath), `changelog[${i}] needs version, date and changes`); });
    }
    const { $schema, ...clean } = meta;
    attributes.push({ ...clean, path: rel(dir), script: script.trimEnd() });
  }
}
const ids = new Set();
for (const a of attributes) { if (ids.has(a.id)) err(a.path, `duplicate id "${a.id}"`); ids.add(a.id); }

// --- packs/<id>.json ---
const packs = [];
for (const f of fs.readdirSync(path.join(ROOT, "packs")).filter(f => f.endsWith(".json")).sort()) {
  const p = path.join(ROOT, "packs", f);
  let pack;
  try { pack = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { err(rel(p), "invalid JSON: " + e.message); continue; }
  validate(pack, packSchema, rel(p));
  if (pack.id !== f.replace(/\.json$/, "")) err(rel(p), `id "${pack.id}" must equal file name`);
  for (const a of pack.attributes || []) if (!ids.has(a)) err(rel(p), `unknown attribute "${a}"`);
  const { $schema, ...clean } = pack;
  packs.push(clean);
}

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n  ` + errors.join("\n  "));
  process.exit(1);
}

const data = { attributes, packs };
const json = JSON.stringify(data, null, 2) + "\n";
const js = "// Generated by scripts/build-library.mjs from attributes/ and packs/. Do not edit by hand.\n" +
  "window.MACATTRIBUTE_LIBRARY = " + JSON.stringify(data) + ";\n";
const outputs = { "library.json": json, "library.js": js };

if (CHECK) {
  const stale = Object.entries(outputs).filter(([f, c]) => !fs.existsSync(path.join(ROOT, f)) || fs.readFileSync(path.join(ROOT, f), "utf8") !== c).map(([f]) => f);
  if (stale.length) { console.error(`✗ ${stale.join(", ")} out of date. Run: node scripts/build-library.mjs`); process.exit(1); }
  console.log(`✓ ${attributes.length} attributes, ${packs.length} packs. Outputs up to date.`);
} else {
  for (const [f, c] of Object.entries(outputs)) fs.writeFileSync(path.join(ROOT, f), c);
  console.log(`✓ ${attributes.length} attributes, ${packs.length} packs → library.js, library.json`);
}
