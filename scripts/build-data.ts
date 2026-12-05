/**
 * Rebuilds the miniature data baked into the app: node scripts/build-data.ts
 * The app can do the same at runtime (Settings → Update game data); this keeps the first start fast.
 */
import { writeFileSync } from "node:fs";
import { buildMiniData } from "../src/lib/data/build.ts";

const out = new URL("../src/lib/data/baked.json", import.meta.url);
const started = Date.now();
const data = await buildMiniData((step) => console.log(`${((Date.now() - started) / 1000).toFixed(1)}s  ${step}`));
writeFileSync(out, JSON.stringify(data));

const counts: Record<string, number> = {};
for (const m of data.minis) for (const s of m.sources) counts[s] = (counts[s] ?? 0) + 1;
console.log(`${data.minis.length} minis`, counts);
console.log(`${Object.keys(data.currencies).length} currencies, ${Object.keys(data.prices).length} prices, ` +
  `${Object.keys(data.achievementPoints).length} achievements with points`);
console.log(`wrote ${out.pathname}`);
