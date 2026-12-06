/** Development only: a fake account for screenshots and UI work without an API key. Open the dev server with ?demo. */
import type { Account } from "./account.ts";
import type { MiniData } from "./data/types.ts";

export function demoAccount(data: MiniData): Account {
  const scored = data.minis.map((m) => [((Math.imul(m.id, 2654435761) >>> 0) % 1000) + (m.order > 3000 ? 700 : 0), m] as const);
  scored.sort((a, b) => a[0] - b[0]);
  const owned = scored.slice(0, 312).map(([, m]) => m);
  const notOwned = scored.slice(312).map(([, m]) => m).filter((m) => m.itemId);
  const wallet = new Map<number, number>();
  const amounts: Record<string, number> = { Coin: 2345678, Karma: 1250000, Laurel: 180, "Magnetite Shard": 950, "Unbound Magic": 12400,
    "Volatile Magic": 8300, "PvP League Ticket": 4, "WvW Skirmish Claim Ticket": 1200, "Guild Commendation": 40, "Trade Contract": 600 };
  for (const [name, v] of Object.entries(amounts)) {
    const id = name === "Coin" ? 1 : data.currencies[name]?.wallet;
    if (id !== undefined) wallet.set(id, v);
  }
  const items = new Map<number, number>();
  const held: Record<string, number> = { "Petrified Wood": 310, "Jade Shard": 140, "Fire Orchid Blossom": 12, "Kralkatite Ore": 900, "Snow Diamond": 25 };
  for (const [name, n] of Object.entries(held)) {
    const id = data.currencies[name]?.item;
    if (id !== undefined) items.set(id, n);
  }
  return {
    name: "Demo.1234",
    permissions: ["account", "unlocks", "progression", "wallet", "inventories", "characters"],
    minis: new Set(owned.map((m) => m.id)),
    wallet,
    achievements: new Map([
      [690, { id: 690, done: true, current: 1, max: 1 }],
      [137, { id: 137, done: false, current: 73, max: 100 }],
      [288, { id: 288, done: false, current: 412, max: 2500 }],
    ]),
    ap: 2950,
    legendaryWeapons: 0,
    stash: new Map(notOwned.slice(0, 3).map((m, i) => [m.itemId!, [["your bank", "shared inventory", "Demo Character's bags"][i]]])),
    items,
    itemsComplete: true,
    loadedAt: new Date(),
  };
}
