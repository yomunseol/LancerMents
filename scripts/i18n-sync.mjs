import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const root = process.cwd();
const blocks = process.argv.slice(2);
if (blocks.length === 0) {
  console.error("usage: node scripts/i18n-sync.mjs VOCAB16 [VOCAB17 ...]");
  process.exit(1);
}

const source = readFileSync(join(root, "lib/i18n/vocab.ts"), "utf8")
  .replace(/: Record<string,\s*string>/g, "")
  .replace(/export const /g, "globalThis.");
const scope = {};
vm.runInNewContext(source, scope);

const { LOCALE_ORDER } = scope;
let total = 0;

for (const code of LOCALE_ORDER) {
  const file = join(root, "messages", `${code}.json`);
  const messages = JSON.parse(readFileSync(file, "utf8"));
  let added = 0;

  for (const block of blocks) {
    const vocab = scope[block];
    if (!vocab) {
      console.error(`unknown vocab block: ${block}`);
      process.exit(1);
    }
    for (const [key, values] of Object.entries(vocab)) {
      const value = values[code] ?? values.en;
      if (typeof value !== "string") {
        console.error(`${block}.${key} has no string for ${code}`);
        process.exit(1);
      }
      if (!(key in messages)) added++;
      messages[key] = value;
      total++;
    }
  }

  writeFileSync(file, JSON.stringify(messages, null, 2) + "\n");
  console.log(`${code}.json: +${added} new`);
}
console.log(`synced ${total} values across ${LOCALE_ORDER.length} locales`);
