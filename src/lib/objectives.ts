/**
 * Hall of Monuments objectives announced before launch (2026-12-08).
 * Tiers are the source achievement's tiers; `announced` marks the tier ArenaNet showed for the HoM.
 * After the patch, replace or extend this list with the real objectives.
 */
import type { Account } from "./account.ts";
import { ICON } from "./gw2/icons.ts";

export interface Objective {
  id: string;
  name: string;
  desc: string;
  icon: string;
  tiers: number[];
  /** Index of the tier shown in the HoM announcement. */
  announced?: number;
  source: string;
  /** Permission that the progress needs, for the hint when it's missing. */
  needs?: string;
  manual?: boolean;
  /** Opens this view from the objective card. */
  browse?: "minis";
  progress?: (a: Account) => number | null;
}

const ach = (a: Account, id: number, whenDone: number) => {
  const p = a.achievements?.get(id);
  if (!a.achievements) return null;
  if (!p) return 0;
  return p.done ? Math.max(p.current ?? 0, whenDone) : p.current ?? 0;
};

export const OBJECTIVES: Objective[] = [
  {
    id: "master-of-heroics", name: "Master of Heroics", desc: "Reach level 80 with one character on your account.",
    icon: ICON.hero, tiers: [1], source: "Achievement: Master of Heroics", needs: "progression",
    progress: (a) => ach(a, 690, 1),
  },
  {
    id: "been-there-done-that", name: "Been There, Done That", desc: "Map-complete all locations in Tyria.",
    icon: ICON.complete, tiers: [25, 50, 75, 100], source: "Achievement: Been There, Done That", needs: "progression",
    progress: (a) => ach(a, 137, 100),
  },
  {
    id: "miniature-aficionado", name: "Miniature Aficionado", desc: "Unlock 400 unique miniatures to your account wardrobe.",
    icon: ICON.miniLlama, tiers: [400], source: "Unlocked miniatures", needs: "unlocks", browse: "minis",
    progress: (a) => a.minis?.size ?? null,
  },
  {
    id: "achiever", name: "Respected Achiever", desc: "Earn at least 5,000 Achievement Points.",
    icon: ICON.heropoint, tiers: [5000, 10000], announced: 0, source: "Total achievement points (approximate)", needs: "progression",
    progress: (a) => a.ap,
  },
  {
    id: "yakslapper", name: "Yakslapper", desc: "Complete a tier of the Yakslapper achievement, then visit a Record Keeper at the Eye of the North.",
    icon: ICON.wvw, tiers: [1, 300, 600, 1250, 2500], announced: 2, source: "Achievement: Yakslapper (WvW) · claim in game", needs: "progression",
    progress: (a) => ach(a, 288, 2500),
  },
  {
    id: "legendary-weapon-owner", name: "Legendary Weapon Owner", desc: "Bind unique legendary weapons.",
    icon: ICON.twilight, tiers: [1, 3], announced: 0, source: "Legendary Armory, weapons only", needs: "inventories",
    progress: (a) => a.legendaryWeapons,
  },
  {
    id: "vistas", name: "Map Completion: Vistas Discovered", desc: "Have a character that has viewed 100 vistas.",
    icon: ICON.vista, tiers: [100], source: "Not in the API. Tick it yourself.", manual: true,
  },
];
