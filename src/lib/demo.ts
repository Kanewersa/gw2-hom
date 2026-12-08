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
    achievements: new Map(
      ([
        [690, true, 1], [137, false, 73], [288, false, 412], [1567, true, 1000], [138, false, 6], [2965, true, 25], [2894, false, 18],
        [9177, false, 7], [247, false, 2640], [241, false, 134], [283, false, 3412], [319, false, 120], [116, false, 17],
        // Hall of Monuments: Master of Heroics and Let Adventure Begin claimed, Introduction and Big Spender under way.
        [10064, true, 2], [9961, true, 2], [9923, true, 2], [10122, false, 3], [9487, false, 35], [9925, true, 1],
        // The game has counted 4 PvP objectives, more than the page knows of: the first PvP reward is unlocked.
        [9819, false, 4],
      ] as const).map(([id, done, current]) => [id, { id, done, current }]),
    ),
    ap: 6950,
    skins: 1840,
    level80: 3,
    legendaries: [
      { id: 30704, kind: "Weapon", name: "Twilight" },
      { id: 30698, kind: "Weapon", name: "Bolt" },
      { id: 74155, kind: "Back", name: "Ad Infinitum" },
      { id: 91536, kind: "Rune", name: "Legendary Rune" },
    ],
    stash: new Map(notOwned.slice(0, 3).map((m, i) => [m.itemId!, [["your bank", "shared inventory", "Demo Character's bags"][i]]])),
    items,
    itemsComplete: true,
    loadedAt: new Date(),
  };
}
