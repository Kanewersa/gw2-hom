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
  loadedAt: Date;
}

export const PERMISSIONS: { name: string; use: string; required?: boolean }[] = [
  { name: "account", use: "account name", required: true },
  { name: "unlocks", use: "unlocked miniatures, Legendary Armory" },
  { name: "progression", use: "achievement progress and points" },
  { name: "wallet", use: "which vendor minis you can afford" },
  { name: "inventories", use: "minis waiting in your bank, Legendary Armory" },
  { name: "characters", use: "minis in your characters' bags" },
];

type Slot = { id: number; count: number } | null;

export async function loadAccount(key: string, data: MiniData): Promise<Account> {
  const info = await api<{ permissions: string[] }>("/tokeninfo", {}, key);
  const has = (p: string) => info.permissions.includes(p);
  const opt = <T>(ok: boolean, load: () => Promise<T>): Promise<T | null> => (ok ? load().catch(() => null) : Promise.resolve(null));

  const [acc, minis, wallet, achievements, armory, stash] = await Promise.all([
    api<{ name: string; daily_ap?: number; monthly_ap?: number }>("/account", {}, key),
    opt(has("unlocks"), () => api<number[]>("/account/minis", {}, key)),
    opt(has("wallet"), () => api<{ id: number; value: number }[]>("/account/wallet", {}, key)),
    opt(has("progression"), () => api<AchievementProgress[]>("/account/achievements", {}, key)),
    opt(has("unlocks") && has("inventories"), () => api<{ id: number }[]>("/account/legendaryarmory", {}, key)),
    opt(has("inventories"), () => loadStash(key, has("characters"), data)),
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
    stash,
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

/** Unused minis in the bank, shared slots and (with the characters permission) bags. */
async function loadStash(key: string, characters: boolean, data: MiniData): Promise<Map<number, string[]>> {
  const miniItems = new Set(data.minis.flatMap((m) => (m.itemId ? [m.itemId] : [])));
  const stash = new Map<number, string[]>();
  const add = (slots: Slot[] | undefined, where: string) => {
    for (const s of slots ?? []) {
      if (!s || !miniItems.has(s.id)) continue;
      const list = stash.get(s.id) ?? [];
      if (!list.includes(where)) list.push(where);
      stash.set(s.id, list);
    }
  };
  const [bank, shared, chars] = await Promise.all([
    api<Slot[]>("/account/bank", {}, key).catch(() => null),
    api<Slot[]>("/account/inventory", {}, key).catch(() => null),
    characters
      ? api<{ name: string; bags?: ({ inventory: Slot[] } | null)[] }[]>("/characters", { ids: "all" }, key).catch(() => null)
      : Promise.resolve(null),
  ]);
  add(bank ?? undefined, "your bank");
  add(shared ?? undefined, "shared inventory");
  for (const c of chars ?? []) for (const bag of c.bags ?? []) add(bag?.inventory, `${c.name}'s bags`);
  return stash;
}
