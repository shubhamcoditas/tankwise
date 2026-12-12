// Turns contracts/openapi.yaml (converted to JSON by js-yaml) into standalone JSON Schemas,
// one file per component under components/schemas. Local component $refs are inlined so the
// result validates with ajv-cli without a resolver. Node built-ins only.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [docPath, outDir] = process.argv.slice(2);
if (!docPath || !outDir) {
  console.error("usage: node extract-schemas.mjs <openapi.json> <out-dir>");
  process.exit(2);
}

const doc = JSON.parse(readFileSync(docPath, "utf8"));

const deref = (node, seen = new Set()) => {
  if (Array.isArray(node)) return node.map((n) => deref(n, seen));
  if (node && typeof node === "object") {
    const ref = node.$ref;
    if (typeof ref === "string" && ref.startsWith("#/components/schemas/")) {
      const key = ref.slice("#/components/schemas/".length);
      if (seen.has(key)) throw new Error(`Circular schema reference: ${key}`);
      return deref(doc.components.schemas[key], new Set([...seen, key]));
    }
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, deref(v, seen)]));
  }
  return node;
};

for (const [name, schema] of Object.entries(doc.components.schemas)) {
  writeFileSync(join(outDir, `${name}.schema.json`), JSON.stringify(deref(schema), null, 2));
  console.log(`wrote ${name}.schema.json`);
}
