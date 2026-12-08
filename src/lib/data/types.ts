/** Where a miniature can come from. A mini usually has several. */
export type SourceKind =
  | "bank"   // already in the player's bank or bags (account data, not in MiniData)
  | "tp"
  | "vendor"
  | "ach"
  | "coll"
  | "story"
  | "forge"
  | "fest"
  | "pvp"
  | "blc"
  | "gem"
  | "other";

/** [amount, currency name]. "Coin" amounts are in copper. In a recipe the "currencies" are the ingredients. */
export type Cost = [number, string];

export interface Offer {
  /** Who sells it, or "Mystic Forge" for a recipe. */
  vendor: string;
  /** Wiki subpage, usually the map or instance of a portable vendor. */
  place?: string;
  /** The bundle or box this offer sells, when the mini comes inside it. */
  via?: string;
  cost: Cost[];
  kind: "vendor" | "fest" | "pvp" | "blc" | "gem" | "forge";
  historical: boolean;
  /** Free-text requirement from the wiki, e.g. "9 Hall of Monuments reward points". */
  requires?: string;
}

/** A way to get a mini that isn't a purchase: a story chapter, a PvP reward track, a random drop, a past promotion. */
export interface Note {
  /** The source list it belongs to. */
  kind: SourceKind;
  /** One line, shown under the mini's name. */
  text: string;
  /** More detail, shown when the row is open. */
  more?: string;
  /** Heading in the Other list. */
  group?: string;
  /** Wiki page with the details; the mini's own page when missing. */
  page?: string;
}

export interface MiniAchievement {
  id: number;
  name: string;
  collection: boolean;
}

export interface Mini {
  id: number;
  itemId?: number;
  name: string;
  /** Wiki page, when it isn't the name. */
  wiki?: string;
  icon: string;
  order: number;
  /** Index into RARITIES. */
  rarity: number;
  tradeable: boolean;
  sources: SourceKind[];
  offers: Offer[];
  achievements: MiniAchievement[];
  notes: Note[];
  /** The in-game "unlock" hint from the API, tags stripped. */
  unlock: string;
  /** For Gem Store minis that aren't in the store now: their last stay, [start, end] as YYYY-MM-DD or "unknown". */
  gemLast?: [string, string];
}

export interface CurrencyInfo {
  icon: string;
  /** Wallet currency id, when the cost is a wallet currency. */
  wallet?: number;
  /** Item id, when the cost is an item. */
  item?: number;
  tradeable?: boolean;
}

/** Achievement points per tier, for the total-AP objective. [counts, points, pointCap] */
export type AchievementPoints = [number[], number[], number];

/** An achievement in an official Hall of Monuments category (in the API since 2026-12-08). */
export interface HomAchievement {
  /** The achievement in the category. Done once its reward is claimed. */
  id: number;
  name: string;
  /** The condition's requirement, with its count filled in. */
  desc: string;
  /** Count of the condition's last tier. */
  goal: number;
  /**
   * The achievement tracking the condition, when the one in the category only stands for claiming the reward
   * ("Complete the respective achievement(s) and claim the reward").
   */
  track?: number;
}

/** A Hall of Monuments achievement category, named like the reward set ("Fundamentals", "Player vs. Player"). */
export interface HomCategory {
  name: string;
  icon: string;
  achievements: HomAchievement[];
}

/** Bump when MiniData changes shape, so data saved by an older build is rebuilt instead of read. */
export const DATA_VERSION = 3;

export interface MiniData {
  version: typeof DATA_VERSION;
  generated: string;
  minis: Mini[];
  currencies: Record<string, CurrencyInfo>;
  /** Lowest sell listing in copper, by item id, at build time. Refreshed live by the app. */
  prices: Record<number, number>;
  achievementPoints: Record<number, AchievementPoints>;
  /** Empty until the API lists the Hall of Monuments; missing in data built before this field existed. */
  hom?: HomCategory[];
}

export const RARITIES = ["Junk", "Basic", "Fine", "Masterwork", "Rare", "Exotic", "Ascended", "Legendary"];
