/** Everything the app reads from a player's account, in one load. */
import { api, apiIds } from "./gw2/api.ts";
import type { MiniData } from "./data/types.ts";

export interface AchievementProgress {
  id: number;
  current?: number;
  max?: number;
  done: boolean;
  repeated?: number;
}

/** A legendary in the Legendary Armory. `kind` is the item type, or the subtype for trinkets and upgrades (Ring, Rune…). */
export interface Legendary {
  id: number;
  kind: string;
  name: string;
}

export interface Account {
  name: string;
  permissions: string[];
  /** null when the key lacks the permission that the field needs. */
  minis: Set<number> | null;
  wallet: Map<number, number> | null;
  achievements: Map<number, AchievementProgress> | null;
  /** Approximate total achievement points, at least the threshold of the highest achiever title unlocked. */
  ap: number | null;
  /** Unique skins in the wardrobe. */
  skins: number | null;
  /** Characters at level 80. */
  level80: number | null;
  legendaries: Legendary[] | null;
  /** Mini item id → places where it sits unused ("your bank", "shared inventory", "Name's bags"). */
  stash: Map<number, string[]> | null;
  /**
   * Held counts of the items some offers cost (map currencies like Petrified Wood, festival items, claim tickets), from
   * material storage, the bank, shared slots and bags. null without the inventories permission.
   */
  items: Map<number, number> | null;
  /** `items` includes every bag. Without it a count can be short, so "not enough" is only a guess. */
  itemsComplete: boolean;
  loadedAt: Date;
}

export const PERMISSIONS: { name: string; use: string; required?: boolean }[] = [
  { name: "account", use: "account name", required: true },
  { name: "unlocks", use: "unlocked miniatures and skins, achiever titles, Legendary Armory" },
  { name: "progression", use: "achievement progress and points" },
  { name: "wallet", use: "which vendor minis you can afford" },
  { name: "inventories", use: "minis waiting in your bank, map currencies for vendor minis, Legendary Armory" },
  { name: "characters", use: "level-80 characters, minis in your characters' bags" },
];

type Slot = { id: number; count: number } | null;
interface Character { name: string; level: number; bags?: ({ inventory: Slot[] } | null)[] }
interface ArmoryItem { id: number; name: string; type: string; details?: { type?: string } }

/** Achiever titles by the points they need, so the AP estimate is at least what the game already granted. */
const AP_TITLES: Record<number, number> = {
  162: 5000, 163: 10000, 164: 15000, 165: 20000, 166: 25000, 167: 30000,
  168: 35000, 169: 40000, 170: 45000, 171: 50000, 199: 55000, 198: 60000,
};

export async function loadAccount(key: string, data: MiniData): Promise<Account> {
  const info = await api<{ permissions: string[] }>("/tokeninfo", {}, key);
  const has = (p: string) => info.permissions.includes(p);
  const opt = <T>(ok: boolean, load: () => Promise<T>): Promise<T | null> => (ok ? load().catch(() => null) : Promise.resolve(null));

  const characters = opt(has("characters"), () => api<Character[]>("/characters", { ids: "all" }, key));
  const [acc, minis, wallet, achievements, legendaries, skins, titles, chars, inv] = await Promise.all([
    api<{ name: string; daily_ap?: number; monthly_ap?: number }>("/account", {}, key),
    opt(has("unlocks"), () => api<number[]>("/account/minis", {}, key)),
    opt(has("wallet"), () => api<{ id: number; value: number }[]>("/account/wallet", {}, key)),
    opt(has("progression"), () => api<AchievementProgress[]>("/account/achievements", {}, key)),
    opt(has("unlocks") && has("inventories"), () => loadLegendaries(key)),
    opt(has("unlocks"), () => api<number[]>("/account/skins", {}, key)),
    opt(has("unlocks"), () => api<number[]>("/account/titles", {}, key)),
    characters,
    opt(has("inventories"), () => loadInventory(key, characters, data)),
  ]);
  const titleAp = Math.max(0, ...(titles ?? []).map((t) => AP_TITLES[t] ?? 0));

  return {
    name: acc.name,
    permissions: info.permissions,
    minis: minis ? new Set(minis) : null,
    wallet: wallet ? new Map(wallet.map((w) => [w.id, w.value])) : null,
    // Only the fields the app uses: the API also sends per-item bit lists, which would bloat the browser cache.
    achievements: achievements ? new Map(achievements.map(({ id, current, max, done, repeated }) => [id, { id, current, max, done, repeated }])) : null,
    ap: achievements ? Math.max(titleAp, achievementPoints(achievements, data) + (acc.daily_ap ?? 0) + (acc.monthly_ap ?? 0)) : null,
    skins: skins?.length ?? null,
    level80: chars ? chars.filter((c) => c.level === 80).length : null,
    legendaries,
    stash: inv?.stash ?? null,
    items: inv?.items ?? null,
    itemsComplete: inv?.itemsComplete ?? false,
    loadedAt: new Date(),
  };
}

/** The account as JSON for the browser cache, so a reload shows it at once and then refreshes. */
export function saveAccount(a: Account): string {
  return JSON.stringify({
    v: 1,
    name: a.name,
    permissions: a.permissions,
    minis: a.minis && [...a.minis],
    wallet: a.wallet && [...a.wallet],
    achievements: a.achievements && [...a.achievements.values()],
    ap: a.ap,
    skins: a.skins,
    level80: a.level80,
    legendaries: a.legendaries,
    stash: a.stash && [...a.stash],
    items: a.items && [...a.items],
    itemsComplete: a.itemsComplete,
    loadedAt: a.loadedAt.toISOString(),
  });
}

export function readAccount(raw: string | null): Account | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (s.v !== 1) return null;
    return {
      name: s.name,
      permissions: s.permissions,
      minis: s.minis && new Set(s.minis),
      wallet: s.wallet && new Map(s.wallet),
      achievements: s.achievements && new Map(s.achievements.map((a: AchievementProgress) => [a.id, a])),
      ap: s.ap,
      // Missing from accounts cached by older builds; the next refresh fills them in.
      skins: s.skins ?? null,
      level80: s.level80 ?? null,
      legendaries: s.legendaries ?? null,
      stash: s.stash && new Map(s.stash),
      // Missing from accounts cached before item counts existed; the next refresh fills them in.
      items: s.items ? new Map(s.items) : null,
      itemsComplete: !!s.itemsComplete,
      loadedAt: new Date(s.loadedAt),
    };
  } catch {
    return null;
  }
}

/** Sum of points for reached tiers, with repeats, capped per achievement. Close to the in-game total, not exact. */
function achievementPoints(progress: AchievementProgress[], data: MiniData): number {
  let total = 0;
  for (const p of progress) {
    const def = data.achievementPoints[p.id];
    if (!def) continue;
    const [counts, points, cap] = def;
    const full = points.reduce((a, b) => a + b, 0);
    let pts = 0;
    counts.forEach((count, i) => {
      if (p.done || (p.current ?? 0) >= count) pts += points[i];
    });
    if (p.repeated) pts += p.repeated * full;
    total += cap >= 0 ? Math.min(pts, cap) : pts;
  }
  return total;
}

/** The Legendary Armory, with the type of each item. */
async function loadLegendaries(key: string): Promise<Legendary[]> {
  const armory = await api<{ id: number }[]>("/account/legendaryarmory", {}, key);
  const items = await apiIds<ArmoryItem>("/items", armory.map((a) => a.id));
  return items.map((i) => ({
    id: i.id,
    kind: (i.type === "Trinket" || i.type === "UpgradeComponent") && i.details?.type ? i.details.type : i.type,
    name: i.name,
  }));
}

interface Inventory {
  stash: Map<number, string[]>;
  items: Map<number, number> | null;
  itemsComplete: boolean;
}

/**
 * Unused minis in the bank, shared slots and (with the characters permission) bags, and how many of each cost item
 * the account holds there and in material storage.
 */
async function loadInventory(key: string, characters: Promise<Character[] | null>, data: MiniData): Promise<Inventory> {
  const miniItems = new Set(data.minis.flatMap((m) => (m.itemId ? [m.itemId] : [])));
  const costItems = new Set(Object.values(data.currencies).flatMap((c) => (c.item ? [c.item] : [])));
  const stash = new Map<number, string[]>();
  const items = new Map<number, number>();
  const count = (id: number, n: number) => {
    if (costItems.has(id)) items.set(id, (items.get(id) ?? 0) + n);
  };
  const add = (slots: Slot[] | undefined, where: string) => {
    for (const s of slots ?? []) {
      if (!s) continue;
      count(s.id, s.count);
      if (!miniItems.has(s.id)) continue;
      const list = stash.get(s.id) ?? [];
      if (!list.includes(where)) list.push(where);
      stash.set(s.id, list);
    }
  };
  const [bank, shared, materials, chars] = await Promise.all([
    api<Slot[]>("/account/bank", {}, key).catch(() => null),
    api<Slot[]>("/account/inventory", {}, key).catch(() => null),
    api<{ id: number; count: number }[]>("/account/materials", {}, key).catch(() => null),
    characters,
  ]);
  add(bank ?? undefined, "your bank");
  add(shared ?? undefined, "shared inventory");
  for (const c of chars ?? []) for (const bag of c.bags ?? []) add(bag?.inventory, `${c.name}'s bags`);
  for (const m of materials ?? []) count(m.id, m.count);
  // Most map currencies sit in material storage, so without it the counts say nothing.
  return { stash, items: materials ? items : null, itemsComplete: !!(materials && bank && shared && chars) };
}
