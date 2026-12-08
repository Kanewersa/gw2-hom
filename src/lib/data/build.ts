/**
 * Builds MiniData from the GW2 API and the Guild Wars 2 Wiki.
 * Used by scripts/build-data.ts (baked into the app) and by the app's "Update game data" button.
 */
import { api, apiIds, wikiAsk, wikiText } from "../gw2/api.ts";
import { CURATED_ACHIEVEMENTS, CURATED_NOTES } from "./curated.ts";
import { DATA_VERSION, RARITIES } from "./types.ts";
import type { AchievementPoints, Cost, CurrencyInfo, HomAchievement, HomCategory, Mini, MiniAchievement, MiniData, Note, Offer, SourceKind } from "./types.ts";

const RENDER = "https://render.guildwars2.com/file/";
const BOUND = new Set(["AccountBound", "SoulbindOnAcquire"]);
const FESTIVAL_VENDOR = /Halloween|Candy Corn|Wintersday|Dragon Bash|New Year|Four Winds|Festival|Super Adventure|Mad King/;
// Not "Clot of Congealed Screams": despite the name it's a Secrets of the Obscure currency, not a Halloween one.
const FESTIVAL_CURRENCY = new Set(["Candy Corn Cob", "Snow Diamond", "Festival Token", "Favor of the Festival", "Jorbreaker",
  "Bauble Bubble", "Plastic Fangs", "Chattering Skull"]);
const FESTIVAL_TEXT = /Wintersday|Halloween|Dragon Bash|Lunar New Year|Super Adventure|Four Winds|Mad King/;
const PVP_VENDOR = /League Vendor/;
const PVP_CURRENCY = new Set(["PvP League Ticket"]);
const CURRENCY_ALIASES: Record<string, string> = { "Trade contract": "Trade Contract", "Trade Contracts": "Trade Contract", "Imperial favor": "Imperial Favor" };
const PERIODIC = new Set(["Daily", "Weekly", "Monthly"]);
/** The API names some minis "((208738))" and points them at item 6. The wiki has the real name and item. */
const PLACEHOLDER = /^\(\(\d+\)\)$/;
/** Wiki vendor subpages for offers that are gone or not on sale now. */
const NOT_NOW = new Set(["historical", "unavailable"]);

interface ApiMini { id: number; name: string; icon: string; order: number; item_id?: number; unlock?: string }
interface ApiItem { id: number; name: string; icon?: string; rarity: string; flags: string[] }
interface ApiCurrency { id: number; name: string; icon: string }
interface ApiGroup { name: string; categories: number[] }
interface ApiCategory { id: number; name: string; icon: string; order: number; achievements: (number | { id: number })[] }
interface ApiAchievement {
  id: number; name: string; description?: string; requirement?: string; flags: string[]; point_cap?: number;
  tiers: { count: number; points: number }[];
  rewards?: { type: string; id?: number }[];
}
type AskRows = Record<string, Record<string, unknown[]>>;
/** A record-type printout: one value list per field. */
type AskRecord = Record<string, { item?: unknown[] }>;
interface WikiOffer { vendor: string; cost: Cost[]; requires: string; via?: string }

export const shortIcon = (url?: string) => (url ?? "").replace(RENDER, "").replace(/\.png$/, "");
const clean = (text?: string) => (text ?? "").replace(/<[^>]+>/g, "").trim();
const text = (v: unknown) => (typeof v === "string" ? v : (v as { fulltext?: string })?.fulltext ?? "");
const push = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};

/** Wiki requirement text without markup: links become their label, achievement anchors become the achievement's name. */
function plainRequirement(raw: string, achievementName: Map<number, string>): string {
  return raw
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
    .replace(/\[\[([^\]]*)\]\]/g, "$1")
    .replace(/^[^#]*#achievement(\d+)$/, (whole, id) => achievementName.get(Number(id)) ?? whole.split("#")[0])
    .replace(/''+/g, "")
    .trim();
}

/** Offers from vendor rows (`?Sells item|?Has vendor|?Has item cost|?Has requirement`), by the page of the item sold. */
function readOffers(rows: AskRows, achievementName: Map<number, string>): Map<string, WikiOffer[]> {
  const out = new Map<string, WikiOffer[]>();
  for (const [key, p] of Object.entries(rows)) {
    const cost: Cost[] = [];
    for (const c of (p["Has item cost"] ?? []) as Record<string, { item?: string[] }>[]) {
      const value = c["Has item value"]?.item?.[0];
      let cur = c["Has item currency"]?.item?.[0];
      if (value === undefined || cur === undefined) continue;
      cur = CURRENCY_ALIASES[cur] ?? cur;
      let amount = Number(value.replace(/,/g, ""));
      if (cur === "Gold") { cur = "Coin"; amount *= 10000; }
      if (Number.isFinite(amount)) cost.push([amount, cur]);
    }
    const vendor = text(p["Has vendor"]?.[0]) || key.split("#")[0];
    const requires = (p["Has requirement"] ?? []).map((r) => plainRequirement(text(r), achievementName)).filter(Boolean).join("; ");
    for (const it of p["Sells item"] ?? []) push(out, text(it), { vendor, cost, requires });
  }
  return out;
}

/** The last stay in the wiki's Gem Store history table, [start, end]. */
function lastGemStay(wikitext: string): [string, string] | undefined {
  const rows = [...wikitext.matchAll(/\{\{\s*Gem Store history table row\s*\|\s*([^|}]*?)\s*\|\s*([^|}]*?)\s*[|}]/g)];
  const last = rows.at(-1);
  return last ? [last[1] || "unknown", last[2] || "unknown"] : undefined;
}

const HOM_GROUP = /Hall of Monuments/i;
/**
 * Most achievements in the Hall of Monuments categories only stand for claiming a reward. The condition is tracked by
 * an achievement of the same name outside any category ("Bind a legendary sigil."), or by an older one ("Fractal Initiate").
 */
const CLAIM = /^Complete the respective achievement\(s\) and claim the reward/i;

/**
 * The official Hall of Monuments categories: every category in the "Hall of Monuments" achievement group
 * ("Monuments: Guild Wars 2", "Fundamentals", "Player vs. Player", "World vs. World", "Monuments: Guild Wars").
 * Their names are matched to reward sets in src/lib/objectives.ts.
 */
function homCategories(
  groups: ApiGroup[], categories: ApiCategory[], achievements: ApiAchievement[], categoryOf: Map<number, number>,
): HomCategory[] {
  const inGroup = new Set(groups.filter((g) => HOM_GROUP.test(g.name)).flatMap((g) => g.categories));
  const byId = new Map(achievements.map((a) => [a.id, a]));
  const byName = new Map<string, ApiAchievement[]>();
  for (const a of achievements) if (!CLAIM.test(a.requirement ?? "")) push(byName, a.name, a);
  /** The achievement tracking a claim's condition: one made for the Hall of Monuments (outside any category) first, then the newest. */
  const conditionOf = (a: ApiAchievement) =>
    (byName.get(a.name) ?? [])
      .filter((b) => b.id !== a.id)
      .sort((x, y) => Number(categoryOf.has(x.id)) - Number(categoryOf.has(y.id)) || y.id - x.id)[0];
  const lines = (s?: string) => clean(s).replace(/[ \t]+\n/g, "\n");

  return categories
    .filter((c) => inGroup.has(c.id))
    .sort((a, b) => a.order - b.order)
    .map((c) => {
      const list: HomAchievement[] = c.achievements.flatMap((e) => {
        const a = byId.get(typeof e === "number" ? e : e.id);
        if (!a) return [];
        const claim = CLAIM.test(a.requirement ?? "");
        const cond = claim ? conditionOf(a) : undefined;
        const t = cond ?? a;
        const goal = t.tiers.at(-1)?.count ?? 1;
        // A claim without a condition has nothing to say; the app falls back to the announced text.
        // The API leaves the count out of the text ("Kill  players."); the game puts the tier's count there.
        const req = claim && !cond ? "" : lines(t.requirement || t.description).replace(/ {2}/, ` ${goal.toLocaleString("en")} `);
        // Achievements made for the Hall of Monuments explain how progress updates; older ones have flavor text there.
        const hint = t.requirement && !categoryOf.has(t.id) ? lines(t.description) : "";
        const desc = [req, hint].filter(Boolean).join("\n\n");
        return [{ id: a.id, name: a.name, desc, goal, ...(cond && { track: cond.id }) }];
      });
      // A condition listed beside its own claim ("Monument to Fundamentals Mastery") shows once.
      const tracked = new Set(list.map((a) => a.track));
      return { name: c.name, icon: shortIcon(c.icon), achievements: list.filter((a) => !tracked.has(a.id)) };
    })
    .filter((c) => c.achievements.length);
}

export type Progress = (message: string) => void;

export async function buildMiniData(progress: Progress = () => {}): Promise<MiniData> {
  progress("Miniatures");
  const apiMinis = await api<ApiMini[]>("/minis", { ids: "all" });

  progress("Wiki pages");
  const wikiPages = new Map<number, { page: string; item?: number }>();
  for (const [page, p] of Object.entries(await wikiAsk("[[Has miniature id::+]]|?Has miniature id|?Has game id"))) {
    const item = Number((p["Has game id"] ?? [])[0]) || undefined;
    for (const id of p["Has miniature id"] ?? []) wikiPages.set(Number(id), { page, item });
  }
  // The wiki page of each mini, when it is surely the same mini: a few miniature ids on the wiki point at another one.
  const pageOf = new Map<number, string>();
  const minis = apiMinis.map((m) => {
    const w = wikiPages.get(m.id);
    if (!w) return m;
    if (PLACEHOLDER.test(m.name)) {
      pageOf.set(m.id, w.page);
      return { ...m, name: w.page, item_id: w.item ?? m.item_id };
    }
    if (w.item === m.item_id || w.page.toLowerCase() === m.name.toLowerCase()) pageOf.set(m.id, w.page);
    return m;
  });

  const items = new Map<number, ApiItem>();
  for (const it of await apiIds<ApiItem>("/items", minis.flatMap((m) => (m.item_id ? [m.item_id] : [])))) items.set(it.id, it);

  progress("Achievements");
  const [groups, categories, achievementIds] = await Promise.all([
    api<ApiGroup[]>("/achievements/groups", { ids: "all" }),
    api<ApiCategory[]>("/achievements/categories", { ids: "all" }),
    api<number[]>("/achievements"),
  ]);
  const achievements = await apiIds<ApiAchievement>("/achievements", achievementIds);
  const collectionCats = new Set(groups.filter((g) => g.name === "Collections").flatMap((g) => g.categories));
  const categoryOf = new Map<number, number>();
  for (const c of categories) for (const e of c.achievements) {
    const id = typeof e === "number" ? e : e.id;
    if (!categoryOf.has(id)) categoryOf.set(id, c.id);
  }
  const miniByItem = new Map(minis.filter((m) => m.item_id).map((m) => [m.item_id!, m.id]));
  const achFor = new Map<number, MiniAchievement[]>();
  const achievementPoints: Record<number, AchievementPoints> = {};
  for (const a of achievements) {
    const cat = categoryOf.get(a.id);
    if (a.tiers.some((t) => t.points) && !a.flags.some((f) => PERIODIC.has(f))) {
      achievementPoints[a.id] = [a.tiers.map((t) => t.count), a.tiers.map((t) => t.points), a.point_cap ?? -1];
    }
    if (cat === undefined) continue;
    for (const r of a.rewards ?? []) {
      const mid = r.type === "Item" && r.id !== undefined ? miniByItem.get(r.id) : undefined;
      if (mid !== undefined) push(achFor, mid, { id: a.id, name: a.name, collection: collectionCats.has(cat) });
    }
  }
  const achievementById = new Map(achievements.map((a) => [a.id, a]));
  for (const [mid, ids] of Object.entries(CURATED_ACHIEVEMENTS)) {
    for (const id of ids) {
      const a = achievementById.get(id);
      const cat = categoryOf.get(id);
      if (!a || achFor.get(Number(mid))?.some((x) => x.id === id)) continue;
      push(achFor, Number(mid), { id, name: a.name, collection: cat !== undefined && collectionCats.has(cat) });
    }
  }
  const achievementName = new Map(achievements.map((a) => [a.id, a.name]));
  const hom = homCategories(groups, categories, achievements, categoryOf);

  progress("Vendors (wiki)");
  const offersByName = readOffers(
    await wikiAsk("[[Sells item.Has item type::Miniature]]|?Sells item|?Has vendor|?Has item cost|?Has requirement"),
    achievementName,
  );

  // Bundles and boxes that surely hold a mini (not by chance), wherever someone sells them.
  progress("Bundles (wiki)");
  const minisInside = new Map<string, Set<string>>();
  const contents = await wikiAsk(
    "[[Has context::Container item]][[Contains item.Has item type::Miniature]][[Has contained item chance::Guaranteed||Choice]]|?Contained in|?Contains item",
  );
  for (const p of Object.values(contents)) {
    const box = text(p["Contained in"]?.[0]);
    const mini = text(p["Contains item"]?.[0]);
    if (box && mini) minisInside.set(box, (minisInside.get(box) ?? new Set()).add(mini));
  }
  const boxOffers = readOffers(
    await wikiAsk("[[Sells item.-Contained in.Contains item.Has item type::Miniature]]|?Sells item|?Has vendor|?Has item cost|?Has requirement"),
    achievementName,
  );
  for (const [box, offers] of boxOffers) {
    for (const mini of minisInside.get(box) ?? []) for (const o of offers) push(offersByName, mini, { ...o, via: box });
  }

  progress("Mystic Forge recipes (wiki)");
  const recipesByPage = new Map<string, Cost[][]>();
  const ingredientIds = new Map<string, number>();
  const recipes = await wikiAsk(
    "[[Has context::Recipe]][[Has recipe source::Mystic forge]][[Has item data object.Has item type::Miniature]]|?Has ingredient with id",
  );
  for (const [key, p] of Object.entries(recipes)) {
    const cost: Cost[] = [];
    for (const rec of (p["Has ingredient with id"] ?? []) as AskRecord[]) {
      const amount = Number(rec["Has ingredient quantity"]?.item?.[0]);
      const name = text(rec["Has ingredient name"]?.item?.[0]);
      const id = Number(rec["Has ingredient id"]?.item?.[0]);
      if (!name || !amount) continue;
      if (id) ingredientIds.set(name, id);
      // A recipe may list the same mini twice.
      const same = cost.find(([, c]) => c === name);
      if (same) same[0] += amount;
      else cost.push([amount, name]);
    }
    if (cost.length) push(recipesByPage, key.split("#")[0], cost);
  }

  progress("Story rewards (wiki)");
  const storyNotes = new Map<string, Note[]>();
  const story = await wikiAsk(
    "[[Has context::Rewarded item]][[Rewards item.Has item type::Miniature]][[Rewarded by.Has context::Story]][[Has rewarded item chance::Guaranteed]]" +
      "|?Rewards item|?Rewarded by|?Rewarded by.Is part of storyline",
  );
  for (const p of Object.values(story)) {
    const mini = text(p["Rewards item"]?.[0]);
    const chapter = text(p["Rewarded by"]?.[0]);
    const line = text(p["Is part of storyline"]?.[0]).replace(/^Guild Wars 2: /, "");
    if (mini && chapter) push(storyNotes, mini, { kind: "story", text: line ? `${line} story: ${chapter}` : `Story chapter: ${chapter}`, page: chapter });
  }

  progress("Currencies");
  const wallet = new Map((await api<ApiCurrency[]>("/currencies", { ids: "all" })).filter((c) => c.name).map((c) => [c.name, c]));
  const used = new Set<string>();
  for (const list of offersByName.values()) for (const o of list) for (const [, c] of o.cost) used.add(c);
  for (const list of recipesByPage.values()) for (const cost of list) for (const [, c] of cost) used.add(c);
  const currencies: Record<string, CurrencyInfo> = {};
  const itemNames: string[] = [];
  for (const name of used) {
    const base = name.replace(" (historical)", "");
    const w = wallet.get(base);
    if (w) currencies[name] = { icon: shortIcon(w.icon), wallet: w.id };
    else if (!ingredientIds.has(base)) itemNames.push(base);
  }
  // Costs paid in items: find their ids on the wiki (recipes already name them), then icons and flags in the API.
  const idByName = new Map(ingredientIds);
  // SMW rejects queries with too many conditions, so ask for 10 pages at a time.
  for (let i = 0; i < itemNames.length; i += 10) {
    const part = itemNames.slice(i, i + 10);
    const found = await wikiAsk(`[[${part.join("||")}]]|?Has game id`);
    for (const [page, p] of Object.entries(found)) {
      const id = Number((p["Has game id"] ?? [])[0]);
      if (id) idByName.set(page, id);
    }
  }
  const costItems = new Map((await apiIds<ApiItem>("/items", idByName.values())).map((it) => [it.id, it]));
  for (const name of used) {
    if (currencies[name]) continue;
    const id = idByName.get(name.replace(" (historical)", ""));
    const it = id !== undefined ? costItems.get(id) : undefined;
    currencies[name] = it ? { icon: shortIcon(it.icon), item: it.id, tradeable: !it.flags.some((f) => BOUND.has(f)) } : { icon: "" };
  }

  progress("Trading Post prices");
  const tradeable = (it?: ApiItem) => !!it && !it.flags.some((f) => BOUND.has(f));
  const priceIds = [
    ...minis.flatMap((m) => (m.item_id && tradeable(items.get(m.item_id)) ? [m.item_id] : [])),
    ...Object.values(currencies).flatMap((c) => (c.item && c.tradeable ? [c.item] : [])),
  ];
  const prices = await fetchPrices(priceIds);

  progress("Putting it together");
  /** Gem Store minis that aren't in the store now. Their last stay comes from the wiki below. */
  const offStore = new Map<string, Mini>();
  const out: Mini[] = minis.map((m) => {
    const it = m.item_id ? items.get(m.item_id) : undefined;
    const page = pageOf.get(m.id);
    const names = [...new Set([page, it?.name, m.name].filter((n): n is string => !!n))];
    const unlock = clean(m.unlock);
    const sources = new Set<SourceKind>();
    if (tradeable(it)) sources.add("tp");
    const offers: Offer[] = [];
    const seen = new Set<string>();
    for (const o of names.flatMap((n) => offersByName.get(n) ?? [])) {
      const sig = JSON.stringify([o.vendor, o.via, o.cost, o.requires]);
      // Re-buy offers for minis you already have don't help anyone collect.
      if (!o.cost.length || seen.has(sig) || /already unlocked/i.test(o.requires)) continue;
      seen.add(sig);
      const [vendor, ...rest] = o.vendor.split("/");
      const place = rest.join("/");
      const historical = NOT_NOW.has(place) || o.cost.some(([, c]) => c.includes("historical"));
      const curs = new Set(o.cost.map(([, c]) => c));
      const kind: Offer["kind"] = curs.has("Gem") ? "gem"
        : [...curs].some((c) => c.includes("Black Lion")) || vendor.includes("Black Lion") ? "blc"
        : PVP_VENDOR.test(vendor) || [...curs].some((c) => PVP_CURRENCY.has(c)) ? "pvp"
        : FESTIVAL_VENDOR.test(o.vendor) || [...curs].some((c) => FESTIVAL_CURRENCY.has(c)) ? "fest"
        : "vendor";
      offers.push({
        vendor, place: place && !NOT_NOW.has(place) ? place : undefined, via: o.via,
        cost: o.cost, kind, historical, requires: o.requires || undefined,
      });
      if (!historical) sources.add(kind);
    }
    const recipeCosts = [...new Set(names.flatMap((n) => recipesByPage.get(n) ?? []))];
    for (const cost of recipeCosts) offers.push({ vendor: "Mystic Forge", cost, kind: "forge", historical: false });
    if (recipeCosts.length) sources.add("forge");

    const achs = achFor.get(m.id) ?? [];
    for (const a of achs) sources.add(a.collection ? "coll" : "ach");
    const notes = [...names.flatMap((n) => storyNotes.get(n) ?? []), ...(CURATED_NOTES[m.id] ?? [])];
    for (const n of notes) sources.add(n.kind);
    if (unlock.includes("Mystic Forge")) sources.add("forge");
    if (unlock.includes("Black Lion")) sources.add("blc");
    if (unlock.includes("Gem Store")) sources.add("gem");
    if (FESTIVAL_TEXT.test(unlock)) sources.add("fest");
    // Sold on its own in the Gem Store before and likely again: list it there rather than under Other.
    const soldBefore = offers.some((o) => o.kind === "gem" && o.historical && !o.via);
    if (!sources.size && soldBefore) sources.add("gem");
    const offStoreNow = sources.has("gem") && soldBefore && !offers.some((o) => o.kind === "gem" && !o.historical);
    if (!sources.size) sources.add("other");
    const mini: Mini = {
      id: m.id, itemId: m.item_id, name: m.name, wiki: page && page !== m.name ? page : undefined,
      icon: shortIcon(m.icon), order: m.order,
      rarity: it && RARITIES.includes(it.rarity) ? RARITIES.indexOf(it.rarity) : 1,
      tradeable: tradeable(it), sources: [...sources].sort(), offers, achievements: achs, notes, unlock,
    };
    if (offStoreNow) offStore.set(page ?? m.name, mini);
    return mini;
  });

  progress("Gem Store history (wiki)");
  for (const [page, wikitext] of await wikiText([...offStore.keys()])) {
    const mini = offStore.get(page);
    const stay = lastGemStay(wikitext);
    if (mini && stay) mini.gemLast = stay;
  }

  return { version: DATA_VERSION, generated: new Date().toISOString(), minis: out, currencies, prices, achievementPoints, hom };
}

/** Lowest sell listing in copper, by item id. Items with no listings are left out. */
export async function fetchPrices(ids: Iterable<number>): Promise<Record<number, number>> {
  const prices: Record<number, number> = {};
  for (const p of await apiIds<{ id: number; sells: { quantity: number; unit_price: number } }>("/commerce/prices", ids)) {
    if (p.sells.quantity) prices[p.id] = p.sells.unit_price;
  }
  return prices;
}

/** Item ids whose price the app refreshes live. */
export function priceIds(data: MiniData): number[] {
  return [
    ...data.minis.flatMap((m) => (m.tradeable && m.itemId ? [m.itemId] : [])),
    ...Object.values(data.currencies).flatMap((c) => (c.item && c.tradeable ? [c.item] : [])),
  ];
}
