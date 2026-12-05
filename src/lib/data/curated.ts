/**
 * Sources the wiki and the API don't hold as data, written by hand from the minis' wiki pages (checked 2026-12-06).
 * Everything here is keyed by mini id. build.ts merges it into what it finds on its own.
 */
import type { Note } from "./types.ts";

/** Headings in the Other list, in this order. Minis with no note at all go last, under NO_DETAILS. */
export const OTHER_GROUPS = ["Account rewards", "Random drops", "Not available now", "Source unknown"] as const;
export const NO_DETAILS = "No details yet";

/** Achievements whose mini reward the API leaves out: it lists another reward, or none. */
export const CURATED_ACHIEVEMENTS: Record<number, number[]> = {
  887: [6886],  // Mini Blue Bauble: Tester of Secrets, Under 3
  902: [7089],  // Mini Mabon: Mabon's Fate (the API lists only the Stash of Astral Coins)
  905: [7018],  // Mini Kryptis Skyscale: A New Look (the API lists only the mount skin)
  1008: [9233], // Mini Super Red Ooze: Submitter of Secrets, Under 3
};

const ACCOUNT = "Account rewards";
const RANDOM = "Random drops";
const GONE = "Not available now";
const UNKNOWN = "Source unknown";

const mistChampion = (champion: string, box: string): Note => ({
  kind: "pvp",
  text: `PvP reward track “Bonus Mist Champion—${champion}”, last chest`,
  more: "The final reward of the track is a box with the mini, 50 Dragonite Ore, 50 Empyreal Fragments, 8 Obsidian Shards and 2 Mystic Clovers.",
  page: box,
});

const superTrio = (box: string): Note => ({
  kind: "fest",
  text: `${box} from the Gem Store, sold during the Super Adventure Festival (April)`,
  page: box,
});

const holographic: Note = {
  kind: "other", group: RANDOM,
  text: "Rare drop from Dragon Coffers",
  more: "Dragon Coffers sell cheaply on the Trading Post and can be opened at any time. During Dragon Bash they also drop from hologram stampedes.",
  page: "Dragon Coffer",
};

const extraLifePack: Note = {
  kind: "other", group: GONE,
  text: "Extra Life Community Pack, given away on the yearly Extra Life streams",
  page: "Extra Life Community Pack",
};

const funko = (figure: string): Note => ({
  kind: "other", group: GONE,
  text: `Code that comes with the ${figure} Funko POP! figure`,
});

export const CURATED_NOTES: Record<number, Note[]> = {
  // PvP
  362: [mistChampion("Nika Miniature", "Nika Mini Reward Box")],
  366: [mistChampion("Grymm Svaard Miniature", "Grymm Mini Reward Box")],
  379: [mistChampion("Turai Ossa Mini", "Turai Ossa Mini Reward Box")],
  388: [mistChampion("Tybalt Miniature", "Mini Tybalt Reward Box")],
  474: [{
    kind: "pvp",
    text: "Llama Mini Choice Box from the PvP League reward track",
    more: "Also the last chest of the Byzantium reward track (first completion per league) and the Tournament of Legends. The League Vendor sells it only once you have it.",
    page: "Llama Mini Choice Box",
  }],
  476: [{ kind: "pvp", text: "3rd place in a monthly Automated Tournament", page: "Automated Tournaments" }],
  478: [{ kind: "pvp", text: "2nd place in a monthly Automated Tournament (Silver Llama Box)", page: "Silver Llama Box" }],
  486: [{ kind: "pvp", text: "1st place in a monthly Automated Tournament (Gold Llama Box)", page: "Gold Llama Box" }],

  // Super Adventure Festival
  133: [superTrio("Mini Super Trio")],
  134: [superTrio("Mini Super Trio")],
  135: [superTrio("Mini Super Trio")],
  185: [superTrio("Mini Super Trio—World 2")],
  186: [superTrio("Mini Super Trio—World 2")],
  187: [superTrio("Mini Super Trio—World 2")],
  887: [{ kind: "fest", text: "Super Adventure Festival only: 8 green baubles in World 3 Test Zone 1", page: "Tester of Secrets, Under 3" }],
  1008: [{ kind: "fest", text: "Super Adventure Festival only: 3 red baubles in World 3 Test Zone 2", page: "Submitter of Secrets, Under 3" }],

  // Quests
  369: [{
    kind: "story",
    text: "Quest for owners of a Mini Angry Chest, from Evon Gnashblade in Lion's Arch",
    more: "Talk to Evon at his desk in The Vaults, then Krepet in Metrica Province. Kill Frostblast in Wayfarer Foothills to get Hyperchill and within about 5 minutes step into the lava at Maelstrom's Core in Mount Maelstrom. The Mini Angry Chest is a Gem Store mini (400 gems, not in the store now).",
    page: "Mini Angry Chest",
  }],

  // Other: account rewards
  289: [{ kind: "other", group: ACCOUNT, text: "Turn on 2-step verification for your ArenaNet account (not for Steam accounts)" }],
  177: [{ kind: "other", group: ACCOUNT, text: "First Birthday Gift, mailed when a character turns one year old", page: "First Birthday Gift" }],

  // Other: random drops
  129: [{
    kind: "other", group: RANDOM,
    text: "Rare drop from Lost Orrian Jewelry Boxes (4,550 karma at karma vendors in Orr)",
    more: "The boxes give some karma back as Liquid Karma; the wiki puts the real cost near 2,000 karma a box. The mini also drops from mobs in Orr.",
    page: "Lost Orrian Jewelry Box",
  }],
  157: [holographic],
  158: [holographic],
  159: [holographic],
  552: [{
    kind: "other", group: RANDOM,
    text: "Chance from the gold chests of griffon adventures (Path of Fire and Living World Season 4 maps)",
  }],
  839: [{
    kind: "other", group: RANDOM,
    text: "Chance from the gold chests of End of Dragons adventures, or the Gyala Delve meta",
    more: "Gold in Jade Bot Rally (Echovald, Gyala Delve, Kaineng), Rolling into the Deep, Siege Stampede or Swift Skiffs. Also a rare reward of “Destroy the ravenous wanderer”.",
  }],
  997: [{ kind: "other", group: RANDOM, text: "Chance from Kela's Coffer, the weekly reward of the raid Guardian's Glade", page: "Kela's Coffer" }],
  1032: [{
    kind: "other", group: RANDOM,
    text: "Chance from Small Obscured Chests and Aetherlocation Treasure in Leyspring Hollows",
    more: "Small Obscured Chests appear after the magic mirror puzzle and take 3 Ethereal Key Charges. Aetherlocation Treasure is found by a skimmer with the Castoran Intuition mastery.",
    page: "Small Obscured Chest",
  }],
  1034: [{ kind: "other", group: RANDOM, text: "Rare drop from Kuda's Cache, the reward of the Depths of Cruelty meta", page: "Kuda's Cache" }],
  1028: [{
    kind: "other", group: UNKNOWN,
    text: "The wiki doesn't say yet. Project 5388 is a boss of the Depths of Cruelty meta in Leyspring Hollows",
    page: "Project 5388",
  }],

  // Other: not available now
  181: [{
    kind: "other", group: GONE,
    text: "Extra Life Victory Cache: buy an Extra Life item in the Gem Store during the yearly charity drive (November)",
    page: "Extra Life Victory Cache",
  }],
  785: [extraLifePack],
  816: [extraLifePack],
  835: [extraLifePack],
  984: [{ kind: "other", group: GONE, text: "2025 Extra Life Donation Bundle, no longer sold", page: "2025 Extra Life Donation Bundle" }],
  781: [{ kind: "other", group: GONE, text: "Promotion codes and Twitch drops, the last in August 2024" }],
  792: [funko("Joko")],
  793: [funko("Baby Aurene")],
  795: [funko("Rytlock")],
  497: [{ kind: "other", group: GONE, text: "Path of Fire pre-purchase bonus (2017)" }],
};
