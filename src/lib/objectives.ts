/**
 * Hall of Monuments reward sets and their objectives, as ArenaNet showed them before launch (2026-12-07). The ones the
 * API doesn't list yet have the game's text from launch day (2026-12-08).
 *
 * Where the condition is clear and the API has the data (an existing achievement, the Legendary Armory, the wardrobe),
 * progress is read from the account. The rest is ticked by hand.
 *
 * Once the API lists the official Hall of Monuments categories ("Update game data" fills MiniData.hom), a set's list is
 * the API's: announced objectives are matched to it by name, and an achievement the API marks done counts as done. The
 * game shows more objectives than the API lists; those follow the API's, marked `unlisted`.
 */
import type { Account, Legendary } from "./account.ts";
import type { HomCategory, MiniData } from "./data/types.ts";
import { ICON } from "./gw2/icons.ts";

export interface RewardSet {
  key: string;
  name: string;
  /** Other names the API may give its category. */
  aliases?: string[];
  icon: string;
  /** Not released yet. Unlocks on its own if the API gets a category for it. */
  locked?: boolean;
  /** Objectives to complete for the set's Monument Mastery. */
  mastery?: number;
  /** "Coming Soon" slots in the announced list. */
  comingSoon?: number;
  note?: string;
}

const LATER = ["Central Tyria", "Heart of Thorns", "Path of Fire", "End of Dragons", "Secrets of the Obscure", "Janthir Wilds", "Visions of Eternity"];

export const SETS: RewardSet[] = [
  { key: "monuments", name: "Monuments: Guild Wars 2", icon: ICON.hom },
  { key: "fundamentals", name: "Fundamentals", icon: ICON.hero, mastery: 35 },
  { key: "pvp", name: "Player vs. Player", aliases: ["PvP"], icon: ICON.pvp, mastery: 20, comingSoon: 7 },
  {
    key: "wvw", name: "World vs. World", aliases: ["WvW"], icon: ICON.wvw, mastery: 20, comingSoon: 7,
    note: "The announcement didn't show the whole list. The rest arrives with the patch.",
  },
  // The Guild Wars 1 Hall of Monuments achievements, moved into the Hall of Monuments group at launch. API only.
  { key: "monuments-gw1", name: "Monuments: Guild Wars", icon: ICON.hom, locked: true },
  ...LATER.map((name) => ({ key: name.toLowerCase().replace(/ /g, "-"), name, icon: "", locked: true })),
];

/** Sets that hold objectives, as opposed to the Monuments overview. */
export const CATEGORY_SETS = SETS.filter((s) => s.key !== "monuments");

export interface Objective {
  id: string;
  set: string;
  name: string;
  desc: string;
  icon: string;
  /** Count to reach; 1 for a plain yes/no. */
  goal: number;
  /** Where the progress comes from, or why it has to be ticked by hand. */
  source: string;
  /** API key permissions the progress needs. */
  needs?: string[];
  progress?: (a: Account) => number | null;
  /** Opens this view from the objective card. */
  browse?: "minis";
  /** In the game's Hall of Monuments category, but not in the API's yet. Joins the API's list by name once it's there. */
  unlisted?: boolean;
  /**
   * The official Hall of Monuments achievement (`id`, done once the reward is claimed) and, when it only stands for the
   * claim, the achievement tracking its condition (`track`, counting up to `goal`).
   */
  api?: { id: number; goal: number; track?: number };
}

export interface Status {
  /** null when the account can't tell (signed out, or a permission is missing). */
  cur: number | null;
  goal: number;
  done: boolean;
  /** Ticked by hand. */
  manual: boolean;
  /** Done, but the game hasn't counted it: its reward isn't claimed yet. */
  unclaimed?: boolean;
}

// ---------- progress sources ----------

/**
 * Progress on an achievement, not capped at `goal`, so the card can show the real count (e.g. all rank points).
 * A done achievement has passed every tier, so it is at least the goal.
 */
function achievement(id: number, goal: number, source: string): Pick<Objective, "goal" | "source" | "needs" | "progress"> {
  return {
    goal, source, needs: ["progression"],
    progress: (a) => {
      if (!a.achievements) return null;
      const p = a.achievements.get(id);
      if (!p) return 0;
      return p.done ? Math.max(p.current ?? 0, goal) : p.current ?? 0;
    },
  };
}

function legendary(test: (l: Legendary) => boolean, goal: number, what: string): Pick<Objective, "goal" | "source" | "needs" | "progress"> {
  return {
    goal, source: `Legendary Armory: ${what}`, needs: ["unlocks", "inventories"],
    progress: (a) => (a.legendaries ? a.legendaries.filter(test).length : null),
  };
}

const kind = (k: string) => (l: Legendary) => l.kind === k;
const named = (re: RegExp, k?: string) => (l: Legendary) => re.test(l.name) && (!k || l.kind === k);

function count(get: (a: Account) => number | null, goal: number, source: string, needs: string): Pick<Objective, "goal" | "source" | "needs" | "progress"> {
  return { goal, source, needs: [needs], progress: get };
}

const NOT_IN_API = "Tick it yourself until the API lists it.";
const MAP_STATS = "Per-character map completion isn't in the API. Tick it yourself.";
const UNSHOWN = "Not described in the announcement.";
const manual = (source = NOT_IN_API) => ({ goal: 1, source });

// ---------- the announced objectives ----------

type Def = Omit<Objective, "set">;

const FUNDAMENTALS: Def[] = [
  { id: "let-adventure-begin", name: "Let Adventure Begin", desc: UNSHOWN, icon: ICON.hero, ...manual() },
  { id: "master-of-heroics", name: "Master of Heroics", desc: "Reach level 80 with one character.", icon: ICON.hero, ...achievement(690, 1, "Achievement: Master of Heroics") },
  {
    id: "commander-of-commanders", name: "Commander of Commanders", desc: "Reach level 80 with at least 5 characters on your account.", icon: ICON.hero,
    ...count((a) => a.level80, 5, "Your characters' levels", "characters"),
  },
  { id: "ready-for-exploration", name: "Ready for Exploration", desc: UNSHOWN, icon: ICON.hero, ...manual() },
  {
    id: "ready-for-battle", name: "Ready for Battle", desc: "Equip the required slots with ascended or higher rarity.", icon: ICON.hero,
    ...manual("Which slots count wasn't shown. Tick it yourself."),
  },
  {
    id: "ready-for-legend", name: "Ready for Legend", desc: "Equip the required slots with legendary rarity.", icon: ICON.hero,
    ...manual("Which slots count wasn't shown. Tick it yourself."),
  },
  { id: "achiever", name: "Achiever", desc: "Earn at least 1,000 achievement points.", icon: ICON.hom, ...count((a) => a.ap, 1000, "Total achievement points (approximate)", "progression") },
  { id: "respected-achiever", name: "Respected Achiever", desc: "Earn at least 5,000 achievement points.", icon: ICON.hom, ...count((a) => a.ap, 5000, "Total achievement points (approximate)", "progression") },
  { id: "acclaimed-achiever", name: "Acclaimed Achiever", desc: "Earn at least 10,000 achievement points.", icon: ICON.hom, ...count((a) => a.ap, 10000, "Total achievement points (approximate)", "progression") },
  { id: "fashion-forward", name: "Fashion Forward", desc: "Add 1,000 unique skins to your account wardrobe.", icon: ICON.fashion, ...achievement(1567, 1000, "Achievement: Fashion Forward") },
  {
    id: "fashion-forefront", name: "Fashion Forefront", icon: ICON.fashion,
    desc: "Add 2,500 unique skins to your account wardrobe.\n\nProgress can be updated by:\n• Unlocking a new skin\n• Visiting a Record Keeper at the Eye of the North",
    ...count((a) => a.skins, 2500, "Unlocked skins", "unlocks"),
  },
  {
    id: "miniature-aficionado", name: "Miniature Aficionado", desc: "Unlock 400 unique miniatures to your account wardrobe.", icon: ICON.miniLlama, browse: "minis",
    ...count((a) => a.minis?.size ?? null, 400, "Unlocked miniatures", "unlocks"),
  },
  { id: "eventful-tyrian-event-completionist", name: "Eventful: Tyrian Event Completionist", desc: "Earn 200 progress points from doing events across Tyria.", icon: ICON.event, ...manual() },
  { id: "eventful-tyrian-emergency-responder", name: "Eventful: Tyrian Emergency Responder", desc: "Earn 2,000 progress points from doing events across Tyria.", icon: ICON.event, ...manual() },
  {
    id: "adventurous-worldwide", name: "Adventurous: Worldwide", desc: "Earn 500 chests by completing any adventure. Higher rankings award more progress.", icon: ICON.adventure,
    ...manual(),
  },
  { id: "resourceful-worldwide", name: "Resourceful: Worldwide", desc: "Successfully gather resources 2,500 times.", icon: ICON.mining, ...manual() },
  { id: "master-crafter", name: "Master Crafter", desc: "Master 8 crafting disciplines.", icon: ICON.tradesman, ...achievement(138, 8, "Achievement: Master Crafter") },
  { id: "big-spender-fundamentals", name: "Big Spender: Fundamentals", desc: UNSHOWN, icon: ICON.coinGold, ...manual() },
  { id: "eventful-annual-festival", name: "Eventful: Annual Festival Meta-achievement", desc: UNSHOWN, icon: ICON.fest, ...manual() },
  { id: "map-hero-challenges", name: "Map Completion: Hero Challenges Completed", desc: "Have a character that has completed 50 hero challenges.", icon: ICON.heropoint, ...manual(MAP_STATS) },
  { id: "map-points-of-interest", name: "Map Completion: Points of Interest Discovered", desc: "Have a character that has discovered 500 points of interest.", icon: ICON.poi, ...manual(MAP_STATS) },
  { id: "map-renown-hearts", name: "Map Completion: Renown Hearts Completed", desc: "Have a character that has completed 50 renown hearts.", icon: ICON.heart, ...manual(MAP_STATS) },
  // Id from the first version of this list, so an earlier tick stays.
  { id: "vistas", name: "Map Completion: Vistas Discovered", desc: "Have a character that has viewed 100 vistas.", icon: ICON.vista, ...manual(MAP_STATS) },
  { id: "map-waypoints", name: "Map Completion: Waypoints Unlocked", desc: "Have a character that has unlocked 200 waypoints.", icon: ICON.waypoint, ...manual(MAP_STATS) },
  { id: "map-maps-completed", name: "Map Completion: Maps Completed", desc: "Earn 100% map completion in 6 maps.", icon: ICON.complete, ...manual(MAP_STATS) },
  { id: "been-there-done-that", name: "Been There, Done That", desc: "Map-complete all locations in Tyria.", icon: ICON.explorer, ...achievement(137, 100, "Achievement: Been There, Done That") },
  { id: "fractal-era-completionist", name: "Fractal Era: Completionist", desc: "Complete 8 Fractal Era achievements.", icon: ICON.fractals, ...manual() },
  {
    id: "fractal-era-freeform-builds", name: "Fractal Era: Freeform Builds", desc: "Earn 1,000 progress points from completing fractals in the Fractals of the Mists with any build.",
    icon: ICON.fractals, ...manual(),
  },
  {
    id: "eventful-fractal-finesser", name: "Eventful: Fractal Finesser", desc: "Complete 25 fractals of scale 51 or higher in the Fractals of the Mists.", icon: ICON.fractal,
    ...manual(),
  },
  { id: "fractal-initiate", name: "Fractal Initiate", desc: "Complete each fractal scale from 1 to 25.", icon: ICON.fractals, ...achievement(2965, 25, "Achievement: Fractal Initiate") },
  { id: "fractal-adept", name: "Fractal Adept", desc: "Complete each fractal scale from 26 to 50.", icon: ICON.fractals, ...achievement(2894, 25, "Achievement: Fractal Adept") },
  { id: "fractal-expert", name: "Fractal Expert", desc: "Complete each fractal scale from 51 to 75.", icon: ICON.fractals, ...achievement(2217, 25, "Achievement: Fractal Expert") },
  { id: "fractal-master", name: "Fractal Master", desc: "Complete each fractal scale from 76 to 100.", icon: ICON.fractals, ...achievement(2415, 25, "Achievement: Fractal Master") },
  {
    id: "incursive-investigation", name: "Incursive Investigation", desc: "Complete 5 key Fractal Incursion achievements.", icon: ICON.incursion,
    ...achievement(8826, 5, "Achievement: Incursive Investigation"),
  },
  { id: "eventful-tyrian-rift-sealer", name: "Eventful: Tyrian Rift Sealer", desc: "Earn 100 progress points by closing rifts anywhere in Tyria.", icon: ICON.rift, ...manual() },
  {
    id: "eventful-convergences", name: "Eventful: Convergences", icon: ICON.convergence,
    desc: "Successfully complete 60 Convergences. The following convergences qualify:\n• Outer Nayos\n• Mount Balrior\n• Nexus of Eternity", ...manual(),
  },
  {
    id: "raid-quickplay-frequenter", name: "Raid Quickplay Frequenter", desc: "Complete 18 quickplay raid encounters.", icon: ICON.raids,
    ...achievement(9177, 18, "Achievement: Raid Quickplay Frequenter"),
  },
  // The announcement had "Raid God: Boss Kills" here; the game has these two instead.
  {
    id: "eventful-quickplay-raid-boss-kills", name: "Eventful: Quickplay Raid Boss Kills", desc: "Earn 50 progress points by defeating raid bosses in quickplay.", icon: ICON.raids,
    ...manual(),
  },
  { id: "eventful-raid-boss-kills", name: "Eventful: Raid Boss Kills", desc: "Earn 100 progress points by defeating raid bosses.", icon: ICON.raid, ...manual() },
  { id: "legendary-weapon-owner", name: "Legendary Weapon Owner", desc: "Bind 1 unique legendary weapon.", icon: ICON.legendaryWeapons, ...legendary(kind("Weapon"), 1, "weapons") },
  { id: "legendary-weapon-triple-threat", name: "Legendary Weapon Triple Threat", desc: "Bind 3 unique legendary weapons.", icon: ICON.legendaryWeapons, ...legendary(kind("Weapon"), 3, "weapons") },
  { id: "legendary-armor-piece-owner", name: "Legendary Armor Piece Owner", desc: "Bind 1 unique legendary armor piece.", icon: ICON.legendaryArmor, ...legendary(kind("Armor"), 1, "armor") },
  { id: "legendary-armor-set-owner", name: "Legendary Armor Set Owner", desc: "Bind 6 unique legendary armor pieces.", icon: ICON.legendaryArmor, ...legendary(kind("Armor"), 6, "armor") },
  { id: "legendary-backpack-owner", name: "Legendary Backpack Owner", desc: "Bind a legendary backpack.", icon: ICON.legendaryBack, ...legendary(kind("Back"), 1, "backpacks") },
  {
    id: "legendary-backpack-ad-infinitum", name: "Legendary Backpack Owner: Ad Infinitum", desc: "Bind the legendary backpack Ad Infinitum.", icon: ICON.legendaryBack,
    ...legendary(named(/^Ad Infinitum$/, "Back"), 1, "Ad Infinitum"),
  },
  { id: "legendary-accessory-owner", name: "Legendary Accessory Owner", desc: "Bind a legendary accessory.", icon: ICON.legendaryTrinkets, ...legendary(kind("Accessory"), 1, "accessories") },
  { id: "legendary-ring-owner", name: "Legendary Ring Owner", desc: "Bind a legendary ring.", icon: ICON.legendaryTrinkets, ...legendary(kind("Ring"), 1, "rings") },
  { id: "legendary-amulet-owner", name: "Legendary Amulet Owner", desc: "Bind a legendary amulet.", icon: ICON.legendaryTrinkets, ...legendary(kind("Amulet"), 1, "amulets") },
  { id: "legendary-rune-owner", name: "Legendary Rune Owner", desc: "Bind a legendary rune.", icon: ICON.legendaryTrinkets, ...legendary(kind("Rune"), 1, "runes") },
  { id: "legendary-sigil-owner", name: "Legendary Sigil Owner", desc: "Bind a legendary sigil.", icon: ICON.legendaryTrinkets, ...legendary(kind("Sigil"), 1, "sigils") },
  { id: "legendary-relic-collector", name: "Legendary Relic Collector", desc: "Bind a legendary relic.", icon: ICON.legendaryTrinkets, ...legendary(kind("Relic"), 1, "relics") },
  {
    id: "been-everywhere-done-everything", name: "Been Everywhere, Done Everything", icon: ICON.explorer,
    desc: "Complete 360 achievements for the Hall of Monuments. Hall of Monuments categories will become available over time, and are permanently available once introduced.\n\n"
      + "Qualifying achievements include:\n• Monument to Mastery achievements\n• All achievements contributing to a Monument to Mastery achievement",
    ...manual(),
  },
  { id: "closer-to-the-stars", name: "Closer to the Stars", desc: "Earn 30 points in the Hall of Monuments.", icon: ICON.hom, ...achievement(116, 30, "Achievement: Closer to the Stars") },
  {
    id: "god-walking-amongst-mortals", name: "God Walking Amongst Mortals", desc: "Earn the title “God Walking Amongst Mortals” in Guild Wars.", icon: ICON.hom,
    ...achievement(141, 1, "Achievement: God Walking Amongst Mortals"),
  },
];

const PVP: Def[] = [
  { id: "pvp-era-completionist", name: "PvP Era: Completionist", desc: "Complete 8 PvP Era objectives.", icon: ICON.pvp, ...manual() },
  { id: "pvp-era-freeform-builds", name: "PvP Era: Freeform Builds", desc: "Earn 1,000 progress points by playing PvP matches with any build.", icon: ICON.pvp, ...manual() },
  {
    id: "pvp-prowess-gladiator-1", name: "PvP Prowess: Gladiator of the Mists I", desc: "Obtain 1,000 rank points from unranked, ranked, or tournament PvP matches.", icon: ICON.pvp,
    ...manual(),
  },
  {
    id: "pvp-prowess-gladiator-2", name: "PvP Prowess: Gladiator of the Mists II", desc: "Obtain 2,000 rank points from unranked, ranked, or tournament PvP matches.", icon: ICON.pvp,
    ...manual(),
  },
  { id: "gladiator-tier-5", name: "Gladiator: Tier 5", desc: "Obtain 2,000 rank points.", icon: ICON.pvp, ...achievement(247, 2000, "Achievement: Gladiator, tier 5") },
  {
    id: "pvp-prowess-slayer-1", name: "PvP Prowess: Slayer of the Mists I", desc: "Kill or help kill 500 enemy players in unranked, ranked, or tournament matches in PvP.", icon: ICON.slayer,
    ...manual(),
  },
  {
    id: "pvp-prowess-slayer-2", name: "PvP Prowess: Slayer of the Mists II", desc: "Kill or help kill 1,000 enemy players in unranked, ranked, or tournament matches in PvP.", icon: ICON.slayer,
    ...manual(),
  },
  { id: "slayer-tier-27", name: "Slayer: Tier 27", desc: "Kill 1,000 players in PvP.", icon: ICON.slayer, ...achievement(239, 1000, "Achievement: Slayer (PvP), tier 27") },
  { id: "pvp-prowess-conqueror", name: "PvP Prowess: Conqueror of the Mists", desc: "Play 50 unranked, ranked, or tournament PvP matches.", icon: ICON.pvp, ...manual() },
  { id: "pvp-prowess-ranked-1", name: "PvP Prowess: Ranked Matches Winner I", desc: "Win 20 ranked PvP matches.", icon: ICON.pvp, ...manual() },
  { id: "pvp-prowess-ranked-2", name: "PvP Prowess: Ranked Matches Winner II", desc: "Win 50 ranked PvP matches.", icon: ICON.pvp, ...manual() },
  { id: "conqueror-tier-21", name: "Conqueror: Tier 21", desc: "Win 100 matches in PvP.", icon: ICON.pvp, ...achievement(241, 100, "Achievement: Conqueror, tier 21") },
  { id: "pvp-prowess-stronghold-1", name: "PvP Prowess: Stronghold Matches I", desc: "Play 20 Stronghold matches in PvP. Wins grant more progress.", icon: ICON.pvp, ...manual() },
  { id: "pvp-prowess-stronghold-2", name: "PvP Prowess: Stronghold Matches II", desc: "Play 50 Stronghold matches in PvP. Wins grant more progress.", icon: ICON.pvp, ...manual() },
  { id: "pvp-prowess-push-1", name: "PvP Prowess: Push Matches I", desc: "Play 20 Push matches in PvP. Wins grant more progress.", icon: ICON.pvp, ...manual() },
  { id: "pvp-prowess-push-2", name: "PvP Prowess: Push Matches II", desc: "Play 50 Push matches in PvP. Wins grant more progress.", icon: ICON.pvp, ...manual() },
  {
    id: "professional-assassin", name: "Professional Assassin", desc: "Kill 200 players in rated arena games.", icon: ICON.slayer,
    ...achievement(240, 200, "Achievement: Professional Assassin"),
  },
  // The announcement said "Road to Victory". Id from then, so an earlier tick stays.
  { id: "road-to-victory", name: "Road of Victory", desc: UNSHOWN, icon: ICON.pvp, ...manual() },
  { id: "pvp-champion", name: "PvP Champion", desc: UNSHOWN, icon: ICON.pvp, ...manual() },
  { id: "triple-pvp-champion", name: "Triple PvP Champion", desc: "Complete any 3 PvP Champion achievement objectives.", icon: ICON.pvp, ...manual() },
  { id: "pvp-map-specialist", name: "PvP Map Specialist", desc: UNSHOWN, icon: ICON.pvp, ...manual() },
  {
    id: "legendary-amulet-transcendence", name: "Legendary Amulet: Transcendence", desc: "Bind the legendary amulet Transcendence.", icon: ICON.legendaryTrinkets,
    ...legendary(named(/^Transcendence$/), 1, "Transcendence"),
  },
  {
    id: "legendary-backpack-the-ascension", name: "Legendary Backpack: The Ascension", desc: "Bind the legendary backpack The Ascension.", icon: ICON.legendaryBack,
    ...legendary(named(/^The Ascension$/), 1, "The Ascension"),
  },
  {
    id: "legendary-armor-glorious", name: "Legendary Armor: Ardent Glorious, Glorious Hero", desc: "Bind a legendary armor piece from PvP.", icon: ICON.legendaryArmor,
    ...legendary(named(/Glorious/, "Armor"), 1, "PvP armor"),
  },
  { id: "pvp-league-leaderboard-contender", name: "PvP League Leaderboard Contender", desc: "Finish 250th place or better in a PvP League.", icon: ICON.pvp, ...manual() },
];

const WVW: Def[] = [
  { id: "wvw-era-completionist", name: "WvW Era: Completionist", desc: "Complete 8 WvW Era objectives.", icon: ICON.wvw, ...manual() },
  {
    id: "wvw-era-freeform-builds", name: "WvW Era: Freeform Builds", desc: "While using any build, earn 1,000 progress points by doing various activities in WvW.", icon: ICON.wvw,
    ...manual(),
  },
  { id: "world-warden-player-kills", name: "World Warden: Player Kills", desc: "Kill 1,500 players for your world.", icon: ICON.wvw, ...manual() },
  { id: "realm-avenger-tier-3", name: "Realm Avenger: Tier 3", desc: "Kill 3,000 players.", icon: ICON.wvw, ...achievement(283, 3000, "Achievement: Realm Avenger, tier 3") },
  { id: "world-warden-objective-capturer", name: "World Warden: Objective Capturer", desc: "Capture 750 objectives for your world.", icon: ICON.wvwCastle, ...manual() },
  {
    id: "take-everything-in-sight-tier-3", name: "Take Everything in Sight: Tier 3", desc: "Capture 1,500 objectives.", icon: ICON.wvwCastle,
    ...achievement(303, 1500, "Achievement: Take Everything in Sight, tier 3"),
  },
  { id: "world-warden-objective-defender", name: "World Warden: Objective Defender", desc: "Defend 200 objectives for your world.", icon: ICON.wvwCastle, ...manual() },
  { id: "stay-out-tier-2", name: "Stay Out!: Tier 2", desc: "Defend 375 objectives.", icon: ICON.wvwCastle, ...achievement(319, 375, "Achievement: Stay Out!, tier 2") },
  { id: "world-warden-caravan-killer", name: "World Warden: Caravan Killer", desc: "Kill 300 enemy supply caravans for your world.", icon: ICON.wvw, ...manual() },
  // Id from the first version of this list.
  { id: "yakslapper", name: "Yakslapper: Tier 3", desc: "Kill 600 supply caravans.", icon: ICON.wvw, ...achievement(288, 600, "Achievement: Yakslapper, tier 3") },
  {
    id: "pack-dolyaks-best-friend-tier-3", name: "A Pack Dolyak's Best Friend: Tier 3", desc: "Successfully escort 600 supply caravans.", icon: ICON.wvw,
    ...achievement(285, 600, "Achievement: A Pack Dolyak's Best Friend, tier 3"),
  },
  { id: "world-warden-camp-capturer", name: "World Warden: Camp Capturer", desc: "Capture 300 supply camps for your world.", icon: ICON.wvwCamp, ...manual() },
  // The announcement said "Tier 3 - Capture 300 supply camps", but tier 3 of Going Camping is 600 (300 is tier 2).
  {
    id: "going-camping-tier-3", name: "Going Camping: Tier 3", desc: "Capture 600 supply camps.", icon: ICON.wvwCamp,
    ...achievement(291, 600, "Achievement: Going Camping, tier 3 (the announcement said 300 camps, which is tier 2)"),
  },
  { id: "world-warden-tower-capturer", name: "World Warden: Tower Capturer", desc: "Capture 250 towers for your world.", icon: ICON.wvwTower, ...manual() },
  {
    id: "its-quite-roomy-in-here-tier-3", name: "It's Quite Roomy in Here: Tier 3", desc: "Capture 500 towers.", icon: ICON.wvwTower,
    ...achievement(297, 500, "Achievement: It's Quite Roomy in Here, tier 3"),
  },
  { id: "world-warden-keep-capturer", name: "World Warden: Keep Capturer", desc: "Capture 125 keeps for your world.", icon: ICON.wvwKeep, ...manual() },
  { id: "world-warden-castle-capturer", name: "World Warden: Castle Capturer", desc: "Capture Stonemist Castle for your world 25 times.", icon: ICON.wvwCastle, ...manual() },
  {
    id: "legendary-armor-triumphant", name: "Legendary Armor: Triumphant Hero", desc: "Bind 1 unique legendary armor piece from WvW.", icon: ICON.legendaryArmor,
    ...legendary(named(/Triumphant/, "Armor"), 1, "WvW armor"),
  },
];

export const OBJECTIVES: Objective[] = [
  ...FUNDAMENTALS.map((o) => ({ ...o, set: "fundamentals" })),
  ...PVP.map((o) => ({ ...o, set: "pvp" })),
  ...WVW.map((o) => ({ ...o, set: "wvw" })),
];

// ---------- merging with the API ----------

const norm = (s: string) => s.toLowerCase().replace(/conquerer/g, "conqueror").replace(/[^a-z0-9]/g, "");

/** The API's category for a set, once there is one. */
export function apiCategory(set: RewardSet, data: MiniData): HomCategory | undefined {
  const names = [set.name, ...(set.aliases ?? [])].map(norm);
  return data.hom?.find((c) => names.includes(norm(c.name)));
}

export const isLocked = (set: RewardSet, data: MiniData) => !!set.locked && !apiCategory(set, data);

/** A released later set has no icon of its own; it takes its API category's. */
export const setIcon = (set: RewardSet, data: MiniData) => set.icon || apiCategory(set, data)?.icon || "";

/**
 * A set's objectives. Without an API category, the announced list. With one, the API's list in the API's order: each
 * achievement takes the announced objective of the same name (its icon and account-based progress) when there is one.
 * After them, the announced objectives the API doesn't list yet, marked `unlisted`.
 */
export function objectivesOf(set: RewardSet, data: MiniData): Objective[] {
  const announced = OBJECTIVES.filter((o) => o.set === set.key);
  const cat = apiCategory(set, data);
  if (!cat) return announced;
  const byName = new Map(announced.map((o) => [norm(o.name), o]));
  const listed = new Set<string>();
  const fromApi = { source: "Hall of Monuments achievement", needs: ["progression"] };
  const list = cat.achievements.map((a): Objective => {
    const api = { id: a.id, goal: a.goal, track: a.track };
    const o = byName.get(norm(a.name));
    if (!o) return { id: `api-${a.id}`, set: set.key, name: a.name, desc: a.desc, icon: set.icon || cat.icon, goal: a.goal, ...fromApi, api };
    listed.add(o.id);
    // An objective once ticked by hand now follows its achievement.
    return { ...o, ...(!o.progress && fromApi), desc: a.desc || o.desc, api };
  });
  return [...list, ...announced.filter((o) => !listed.has(o.id)).map((o) => ({ ...o, unlisted: true }))];
}

/**
 * Where an objective stands. The game's own Hall of Monuments achievement wins when it says done (reward claimed);
 * then its condition's achievement when that says done; then the condition read from the account (which the game may
 * not have credited yet); then the condition's progress; then the player's own tick. Done without the claim is marked
 * `unclaimed`.
 */
export function statusOf(o: Objective, account: Account | null, ticked: Record<string, boolean>): Status {
  const achievements = o.api ? account?.achievements : undefined;
  const claim = o.api && achievements?.get(o.api.id);
  const cond = o.api?.track !== undefined ? achievements?.get(o.api.track) : claim;
  if (o.api && claim?.done) return { cur: o.api.goal, goal: o.api.goal, done: true, manual: false };
  if (o.api && cond?.done) return { cur: o.api.goal, goal: o.api.goal, done: true, manual: false, unclaimed: true };
  if (o.progress) {
    const cur = account ? o.progress(account) : null;
    const done = cur !== null && cur >= o.goal;
    if (cur !== null || !achievements) return { cur, goal: o.goal, done, manual: false, unclaimed: done && !!achievements };
  }
  if (o.api && achievements) return { cur: Math.min(cond?.current ?? 0, o.api.goal), goal: o.api.goal, done: false, manual: false };
  const done = !!ticked[o.id];
  return { cur: done ? 1 : 0, goal: 1, done, manual: true };
}

/** Permissions the objective needs that the account's key lacks. */
export const missingPermissions = (o: Objective, a: Account) => (o.needs ?? []).filter((p) => !a.permissions.includes(p));
