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

export interface Account {
  name: string;
  permissions: string[];
  /** null when the key lacks the permission that the field needs. */
  minis: Set<number> | null;
  wallet: Map<number, number> | null;
  achievements: Map<number, AchievementProgress> | null;
  /** Approximate total achievement points. */
  ap: number | null;
  legendaryWeapons: number | null;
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
  { name: "unlocks", use: "unlocked miniatures, Legendary Armory" },
  { name: "progression", use: "achievement progress and points" },
  { name: "wallet", use: "which vendor minis you can afford" },
  { name: "inventories", use: "minis waiting in your bank, map currencies for vendor minis, Legendary Armory" },
  { name: "characters", use: "minis in your characters' bags" },
];

type Slot = { id: number; count: number } | null;

export async function loadAccount(key: string, data: MiniData): Promise<Account> {
  const info = await api<{ permissions: string[] }>("/tokeninfo", {}, key);
  const has = (p: string) => info.permissions.includes(p);
  const opt = <T>(ok: boolean, load: () => Promise<T>): Promise<T | null> => (ok ? load().catch(() => null) : Promise.resolve(null));

  const [acc, minis, wallet, achievements, armory, inv] = await Promise.all([
    api<{ name: string; daily_ap?: number; monthly_ap?: number }>("/account", {}, key),
    opt(has("unlocks"), () => api<number[]>("/account/minis", {}, key)),
    opt(has("wallet"), () => api<{ id: number; value: number }[]>("/account/wallet", {}, key)),
    opt(has("progression"), () => api<AchievementProgress[]>("/account/achievements", {}, key)),
    opt(has("unlocks") && has("inventories"), () => api<{ id: number }[]>("/account/legendaryarmory", {}, key)),
    opt(has("inventories"), () => loadInventory(key, has("characters"), data)),
  ]);

  let legendaryWeapons: number | null = null;
  if (armory) {
    const items = await apiIds<{ id: number; type: string }>("/items", armory.map((a) => a.id)).catch(() => null);
    legendaryWeapons = items ? items.filter((i) => i.type === "Weapon").length : null;
  }

  return {
    name: acc.name,
    permissions: info.permissions,
    minis: minis ? new Set(minis) : null,
    wallet: wallet ? new Map(wallet.map((w) => [w.id, w.value])) : null,
    // Only the fields the app uses: the API also sends per-item bit lists, which would bloat the browser cache.
    achievements: achievements ? new Map(achievements.map(({ id, current, max, done, repeated }) => [id, { id, current, max, done, repeated }])) : null,
    ap: achievements ? achievementPoints(achievements, data) + (acc.daily_ap ?? 0) + (acc.monthly_ap ?? 0) : null,
    legendaryWeapons,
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
    legendaryWeapons: a.legendaryWeapons,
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
      legendaryWeapons: s.legendaryWeapons,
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

interface Inventory {
  stash: Map<number, string[]>;
  items: Map<number, number> | null;
  itemsComplete: boolean;
}

/**
 * Unused minis in the bank, shared slots and (with the characters permission) bags, and how many of each cost item
 * the account holds there and in material storage.
 */
async function loadInventory(key: string, characters: boolean, data: MiniData): Promise<Inventory> {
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
    characters
      ? api<{ name: string; bags?: ({ inventory: Slot[] } | null)[] }[]>("/characters", { ids: "all" }, key).catch(() => null)
      : Promise.resolve(null),
  ]);
  add(bank ?? undefined, "your bank");
  add(shared ?? undefined, "shared inventory");
  for (const c of chars ?? []) for (const bag of c.bags ?? []) add(bag?.inventory, `${c.name}'s bags`);
  for (const m of materials ?? []) count(m.id, m.count);
  // Most map currencies sit in material storage, so without it the counts say nothing.
  return { stash, items: materials ? items : null, itemsComplete: !!(materials && bank && shared && chars) };
}
