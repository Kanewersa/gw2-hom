/** Pure helpers for the miniature browser: costs, affordability, filtering, sorting. */
import type { Account } from "./account.ts";
import type { CurrencyInfo, Mini, MiniAchievement, MiniData, Offer, SourceKind } from "./data/types.ts";
import { NO_DETAILS, OTHER_GROUPS } from "./data/curated.ts";
import { ICON } from "./gw2/icons.ts";

export type Show = "missing" | "owned" | "all";
export type Sort = "cheap" | "dear" | "afford" | "progress" | "fest" | "kind" | "tickets" | "tickets-most" | "statuettes" | "name" | "new";
export type SourceFilter = SourceKind | "all";

export const SOURCES: { key: SourceFilter; label: string; icon: string }[] = [
  { key: "all", label: "All miniatures", icon: ICON.miniLlama },
  { key: "bank", label: "In your bank", icon: ICON.bank },
  { key: "tp", label: "Trading Post", icon: ICON.tp },
  { key: "vendor", label: "Vendors", icon: ICON.vendor },
  { key: "ach", label: "Achievements", icon: ICON.hero },
  { key: "coll", label: "Collections", icon: ICON.collections },
  { key: "story", label: "Story & quests", icon: ICON.story },
  { key: "forge", label: "Mystic Forge", icon: ICON.forge },
  { key: "fest", label: "Festivals", icon: ICON.fest },
  { key: "pvp", label: "PvP", icon: ICON.pvp },
  { key: "blc", label: "Black Lion", icon: ICON.claimTicket },
  { key: "gem", label: "Gem Store", icon: ICON.gem },
  { key: "other", label: "Other", icon: ICON.poi },
];

export const GOAL = 400;

export const sourceIcon = (kind: SourceFilter) => SOURCES.find((s) => s.key === kind)?.icon ?? ICON.poi;

/** A Gem Store stay as text, e.g. "Sep 18 – Oct 2, 2026". */
export function formatStay([start, end]: [string, string]): string {
  const date = (d: string, year: boolean) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) });
  if (!/^\d{4}-\d\d-\d\d$/.test(start)) return "date unknown";
  if (!/^\d{4}-\d\d-\d\d$/.test(end)) return `from ${date(start, true)}`;
  return `${date(start, start.slice(0, 4) !== end.slice(0, 4))} – ${date(end, true)}`;
}
export const currencyLabel = (name: string) => (name === "Coin" ? "Gold" : name);

export function currencyIcon(name: string, currencies: Record<string, CurrencyInfo>): string {
  return name === "Coin" ? ICON.coinGold : currencies[name]?.icon ?? "";
}

/**
 * Cheapest price in copper: the TP listing, or an offer (a vendor, a bundle, a Mystic Forge recipe) paid only in coin
 * and items from the TP. `via` is that offer; none means the TP.
 */
export function goldCost(m: Mini, prices: Record<number, number>, currencies: Record<string, CurrencyInfo>): { copper: number; via?: Offer } | null {
  let best: { copper: number; via?: Offer } | null = m.tradeable && m.itemId && prices[m.itemId] !== undefined ? { copper: prices[m.itemId] } : null;
  for (const o of m.offers) {
    if (o.historical || o.requires) continue;
    const total = offerGold(o, prices, currencies);
    if (total !== null && (best === null || total < best.copper)) best = { copper: total, via: o };
  }
  return best;
}

/** An offer's cost in copper, when it is all coin and items from the TP. */
export function offerGold(o: Offer, prices: Record<number, number>, currencies: Record<string, CurrencyInfo>): number | null {
  let total = 0;
  for (const [amount, cur] of o.cost) {
    if (cur === "Coin") { total += amount; continue; }
    const info = currencies[cur];
    const price = info?.item && info.tradeable ? prices[info.item] : undefined;
    if (price === undefined) return null;
    total += amount * price;
  }
  return Math.round(total);
}

/** The usual Gem Store price of a mini that isn't in the store now: the highest of its past prices (the rest were sales). */
export function pastGemPrice(m: Mini): number | null {
  const amounts = m.offers.filter((o) => o.kind === "gem" && o.historical && !o.via).flatMap((o) => o.cost.filter(([, c]) => c === "Gem").map(([n]) => n));
  return amounts.length ? Math.max(...amounts) : null;
}

export class Wallet {
  constructor(private account: Account | null, private currencies: Record<string, CurrencyInfo>) {}

  /** The key can read the wallet. */
  get known(): boolean {
    return !!this.account?.wallet;
  }

  /** Amount held, or null when unknown (the key can't read the wallet, or the inventories for an item). */
  have(cur: string): number | null {
    const info = this.currencies[cur];
    if (info?.wallet !== undefined) return this.account?.wallet ? this.account.wallet.get(info.wallet) ?? 0 : null;
    if (info?.item !== undefined) return this.account?.items ? this.account.items.get(info.item) ?? 0 : null;
    return null;
  }

  /** true / false, or null when the wallet can't tell. */
  affords(o: Offer): boolean | null {
    if (o.requires) return false;
    let unknown = false;
    for (const [amount, cur] of o.cost) {
      const h = this.have(cur);
      // An item count that left out some bags may be short.
      if (h === null || (h < amount && this.currencies[cur]?.item !== undefined && !this.account?.itemsComplete)) unknown = true;
      else if (h < amount) return false;
    }
    return unknown ? null : true;
  }
}

export interface MiniView {
  mini: Mini;
  gold: number | null;
  /** The offer behind `gold`; none when it is the TP price. */
  goldVia?: Offer;
  owned: boolean;
  stash: string[] | undefined;
  sources: SourceKind[];
}

export function viewOf(m: Mini, data: MiniData, prices: Record<number, number>, account: Account | null): MiniView {
  const stash = m.itemId ? account?.stash?.get(m.itemId) : undefined;
  const owned = account?.minis?.has(m.id) ?? false;
  const gold = goldCost(m, prices, data.currencies);
  return {
    mini: m,
    gold: gold?.copper ?? null,
    goldVia: gold?.via,
    owned,
    stash: owned ? undefined : stash,
    sources: stash && !owned ? ["bank", ...m.sources] : m.sources,
  };
}

export function liveOffers(m: Mini, kind?: Offer["kind"], currency?: string | null): Offer[] {
  return m.offers.filter((o) => !o.historical && (!kind || o.kind === kind) && (!currency || o.cost.some(([, c]) => c === currency)));
}

/** The achievement whose progress stands for a mini in the Achievements or Collections list. */
export function achievementFor(m: Mini, collection: boolean): MiniAchievement | undefined {
  return m.achievements.find((a) => a.collection === collection) ?? m.achievements[0];
}

/** Festivals in calendar order. `last` is the last month (1–12) it usually runs in. */
export const FESTIVALS: { label: string; last: number; match: RegExp }[] = [
  { label: "Lunar New Year", last: 2, match: /New Year/ },
  { label: "Super Adventure Festival", last: 4, match: /Super Adventure|Bauble Bubble/ },
  { label: "Dragon Bash", last: 6, match: /Dragon Bash|Jorbreaker/ },
  { label: "Festival of the Four Winds", last: 8, match: /Four Winds|Festival Rewards|Festival Token|Favor of the Festival/ },
  { label: "Halloween", last: 10, match: /Halloween|Candy Corn|Mad King|Plastic Fangs|Chattering Skull/ },
  { label: "Wintersday", last: 12, match: /Wintersday|Snow Diamond|Snowflake/ },
];
const OTHER_FESTIVAL = "Other festivals";
const festivalCache = new WeakMap<Mini, number>();

/** Index into FESTIVALS, from the festival vendors and currencies, else festival notes, else the unlock hint. -1 if unknown. */
export function festivalOf(m: Mini): number {
  let i = festivalCache.get(m);
  if (i === undefined) {
    const offers = liveOffers(m, "fest");
    const notes = m.notes.filter((n) => n.kind === "fest");
    const text = offers.length ? offers.map((o) => [o.vendor, o.place, ...o.cost.map(([, c]) => c)].join(" ")).join(" ")
      : notes.length ? notes.map((n) => n.text).join(" ") : m.unlock;
    i = FESTIVALS.findIndex((f) => f.match.test(text));
    festivalCache.set(m, i);
  }
  return i;
}

/** Festival indexes, the one running or coming next first. */
function festivalOrder(month = new Date().getMonth() + 1): number[] {
  return FESTIVALS.map((f, i) => [(f.last - month + 12) % 12, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
}

/** Second rank value for "no amount known"; only used where the order is ascending. */
const NONE = Number.MAX_SAFE_INTEGER;
const TICKET = "Black Lion Miniature Claim Ticket";
const STATUETTE = "Black Lion Statuette";

export function cheapRank(v: MiniView, wallet: Wallet): [number, number] {
  if (v.stash) return [0, 0];
  if (v.gold !== null) return [1, v.gold];
  const offers = liveOffers(v.mini).filter((o) => o.kind !== "gem");
  if (offers.some((o) => wallet.affords(o))) return [2, 0];
  if (offers.length) return [3, 0];
  return [4, 0];
}

/**
 * The least of one currency the mini costs: offers you can use first, then offers with a requirement,
 * then minis whose unlock hint names the currency without an amount, then the rest.
 */
function amountRank(m: Mini, kind: Offer["kind"], currency: string, hint?: RegExp): [number, number] {
  const amounts = liveOffers(m, kind, currency).map((o) => [o.requires ? 1 : 0, o.cost.find(([, c]) => c === currency)![0]] as [number, number]);
  return amounts.sort((a, b) => a[0] - b[0] || a[1] - b[1])[0] ?? [hint?.test(m.unlock) ? 2 : 3, 0];
}

/** Heading of a mini in the Other list, from its note. */
function otherGroup(m: Mini): string {
  return m.notes.find((n) => n.kind === "other")?.group ?? NO_DETAILS;
}

function progressRank(m: Mini, account: Account | null, collection: boolean): [number, number] {
  const a = achievementFor(m, collection);
  const p = a && account?.achievements?.get(a.id);
  if (!p) return [2, 0];
  if (p.done) return [0, 0];
  return [1, p.max ? -(p.current ?? 0) / p.max : 0];
}

export interface SortContext {
  wallet: Wallet;
  account: Account | null;
  /** The vendor currency picked in the sidebar. */
  currency: string | null;
}

export interface SortOption {
  key: Sort;
  label: string;
  /** Lower sorts first. The first number is a tier and keeps its order; the second is reversed by `desc`. Ties go by name. */
  rank: (v: MiniView) => [number, number];
  desc?: boolean;
  /** A heading over each run of rows with the same value. */
  group?: (v: MiniView) => string;
  /** The currency whose offer fills the price column. */
  currency?: string;
}

/** The sort orders that make sense for one source. The first is the default. */
export function sortOptions(source: SourceFilter, { wallet, account, currency }: SortContext): SortOption[] {
  const name: SortOption = { key: "name", label: "Name", rank: () => [0, 0] };
  const newest: SortOption = { key: "new", label: "Newest", rank: (v) => [0, v.mini.order], desc: true };
  const byGold: SortOption[] = [
    { key: "cheap", label: "Cheapest first", rank: (v) => cheapRank(v, wallet) },
    { key: "dear", label: "Most expensive first", rank: (v) => [v.gold === null ? 1 : 0, v.gold ?? 0], desc: true },
  ];
  const byAmount = (kind: Offer["kind"], cur: string): SortOption[] => [
    { key: "cheap", label: "Cheapest first", rank: (v) => amountRank(v.mini, kind, cur) },
    { key: "dear", label: "Most expensive first", rank: (v) => amountRank(v.mini, kind, cur), desc: true },
  ];

  switch (source) {
    case "bank":
    case "story":
    case "pvp":
      return [name, newest];
    case "other": {
      const order: string[] = [...OTHER_GROUPS, NO_DETAILS];
      return [
        { key: "kind", label: "By kind", rank: (v) => [order.indexOf(otherGroup(v.mini)), 0], group: (v) => otherGroup(v.mini) },
        name, newest,
      ];
    }
    case "ach":
    case "coll": {
      const coll = source === "coll";
      return [
        ...(account?.achievements ? [{ key: "progress", label: "Closest to done", rank: (v) => progressRank(v.mini, account, coll) } satisfies SortOption] : []),
        name, newest,
      ];
    }
    case "fest": {
      const order = festivalOrder();
      const cost = (m: Mini) => Math.min(NONE, ...liveOffers(m, "fest").map((o) => o.cost.reduce((sum, [n]) => sum + n, 0)));
      return [
        {
          key: "fest", label: "By festival",
          // One festival's offers share currencies, so the plain sum of amounts orders them well enough.
          rank: (v) => { const i = festivalOf(v.mini); return [i < 0 ? order.length : order.indexOf(i), cost(v.mini)]; },
          group: (v) => FESTIVALS[festivalOf(v.mini)]?.label ?? OTHER_FESTIVAL,
        },
        name, newest,
      ];
    }
    case "blc":
      return [
        ...byGold,
        { key: "tickets", label: "Fewest claim tickets", rank: (v) => amountRank(v.mini, "blc", TICKET, /Claim Ticket/), currency: TICKET },
        { key: "tickets-most", label: "Most claim tickets", rank: (v) => amountRank(v.mini, "blc", TICKET, /Claim Ticket/), desc: true, currency: TICKET },
        { key: "statuettes", label: "Statuettes first", rank: (v) => amountRank(v.mini, "blc", STATUETTE, /Statuette/), currency: STATUETTE },
        name, newest,
      ];
    case "gem": {
      // In the store now first, by price; then the rest, latest stay first.
      const inStore = (v: MiniView) => liveOffers(v.mini, "gem").length > 0;
      const rank = (v: MiniView): [number, number] =>
        inStore(v) ? amountRank(v.mini, "gem", "Gem") : [4, -(Date.parse(v.mini.gemLast?.[0] ?? "") || 0)];
      const group = (v: MiniView) => (inStore(v) ? "In the Gem Store now" : "Not in the Gem Store now");
      return [
        { key: "cheap", label: "Cheapest first", rank, group },
        { key: "dear", label: "Most expensive first", rank: (v) => (inStore(v) ? rank(v) : [4, 0]), desc: true, group },
        name, newest,
      ];
    }
    case "vendor": {
      const afford: SortOption = {
        key: "afford", label: "Affordable first",
        rank: (v) => {
          const can = liveOffers(v.mini, "vendor", currency).map((o) => wallet.affords(o));
          const tier = can.includes(true) ? 0 : can.includes(null) ? 1 : can.length ? 2 : 3;
          return [tier, currency ? amountRank(v.mini, "vendor", currency)[1] : v.gold ?? NONE];
        },
      };
      return [...(currency ? byAmount("vendor", currency) : byGold), ...(wallet.known ? [afford] : []), name, newest];
    }
    default:
      return [...byGold, name, newest];
  }
}

export function sortViews(list: MiniView[], opt: SortOption): MiniView[] {
  const dir = opt.desc ? -1 : 1;
  return list
    .map((v) => [opt.rank(v), v] as const)
    .sort(([a, va], [b, vb]) => a[0] - b[0] || dir * (a[1] - b[1]) || va.mini.name.localeCompare(vb.mini.name))
    .map(([, v]) => v);
}
