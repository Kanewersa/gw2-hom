/**
 * The reward track of each set: the panel's "Complete any 7 for your next reward". Guild Wars 3 rewards, so the GW2
 * API doesn't have them; a reward counts as unlocked once enough of the set's objectives are complete.
 *
 * From the Guild Wars 3 wiki (Hall of Monuments, and each reward's page and concept art), 2026-12-08.
 */

export interface TrackReward {
  id: string;
  name: string;
  /** Objectives complete in the set to earn it. */
  at: number;
  /** The reward's flavor text. */
  desc: string;
  /** Concept art on the Guild Wars 3 wiki: "<hash dirs>/<file>". None until the wiki has it. */
  art?: string;
  /** Horizontal point of the art to keep in view, in %. */
  x?: number;
}

const WIKI_IMAGES = "https://wiki.guildwars3.com/images/";
/** Shown for a reward without art of its own. */
export const REWARD_BOX = "e/ed/Hall_of_Monuments_reward_box_concept_art.jpg";

/** A thumbnail of the art; the wiki scales it on request. */
export function artUrl(art: string, width: number): string {
  const file = art.slice(art.lastIndexOf("/") + 1);
  return `${WIKI_IMAGES}thumb/${encodeURI(art)}/${width}px-${encodeURIComponent(file)}`;
}

type Def = Omit<TrackReward, "id">;
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const prismatic = (part: string) =>
  `An incomparable ${part} of exquisite grace, beauty, and power. Reserved for only the most dedicated of champions.`;
const obsidian = (part: string) => `A legendary ${part} of timeless design, this prestigious armor is the envy of heroes across the Mists.`;
const glorious = (part: string) => `This ${part} bears the mark of one who has conquered the world of arena combat. A champion among champions.`;
const triumphant = (part: string) =>
  `This ${part} denotes one who has mastered the art of war, from roaming the battlefield as a scout to capturing the heart of an enemy fortress.`;

const DEFS: Record<string, Def[]> = {
  // "Monuments: Guild Wars 2" counts the Monument Masteries and the rest of its own objectives.
  monuments: [
    {
      at: 3, name: "Prismatic Jewelry", art: "f/f5/Prismatic_Jewelry_concept_art.jpg", x: 55,
      desc: "An exceptional piece of jewelry, shimmering with a multitude of reflections and precious gems.",
    },
    { at: 4, name: "Prismatic Hero's Inner Armor", desc: prismatic("inner armor") },
    { at: 5, name: "Prismatic Hero's Outer Armor", desc: prismatic("outer armor") },
    { at: 6, name: "Prismatic Hero's Helm", desc: prismatic("helm") },
    {
      at: 7, name: "Prismatic Aura", art: "5/5f/Prismatic_Aura_concept_art.jpg", x: 42,
      desc: "An aura which glints with every color in the spectrum, causing the wearer to appear iridescent.",
    },
    {
      at: 8, name: "Prestige Dye: Prism Pink", art: "9/97/Prestige_Dye-_Prism_Pink_concept_art.jpg",
      desc: "A vibrant dye promising a magical dawn. Use to show your inner strength and monumental accomplishment.",
    },
  ],
  fundamentals: [
    { at: 7, name: "Obsidian Inner Armor", art: "a/ac/Obsidian_Inner_Armor_concept_art.jpg", x: 48, desc: obsidian("inner layer") },
    { at: 14, name: "Obsidian Outer Armor", art: "2/2f/Obsidian_Outer_Armor_concept_art.jpg", x: 48, desc: obsidian("outer layer") },
    {
      at: 21, name: "Reawakening Face Paint", art: "0/00/Reawakening_Face_Paint_concept_art.jpg", x: 22,
      desc: "Face markings which convey the meaning and purpose behind your story. Wear them with pride.",
    },
    { at: 28, name: "Obsidian Helm", art: "6/60/Obsidian_Helm_concept_art.jpg", x: 50, desc: obsidian("helm") },
    {
      at: 35, name: "Prestige Dye: Core White", art: "3/3e/Prestige_Dye-_Core_White_concept_art.jpg",
      desc: "The finest dye makers have worked tirelessly to perfect this most brilliant white. Use when you wish to stand out from the crowd.",
    },
  ],
  pvp: [
    { at: 4, name: "Glorious Hero's Inner Armor", art: "8/8b/Glorious_Hero's_Inner_Armor_concept_art.jpg", x: 54, desc: glorious("inner armor") },
    { at: 8, name: "Glorious Hero's Outer Armor", art: "d/d0/Glorious_Hero's_Outer_Armor_concept_art.jpg", x: 50, desc: glorious("outer armor") },
    {
      at: 12, name: "Gladiator's Eye Patch", art: "e/e8/Gladiator's_Eye_Patch_concept_art.jpg", x: 62,
      desc: "Victory in combat does not come without its price. This patch will serve those who have paid that price with “an eye for an eye.”",
    },
    { at: 16, name: "Glorious Hero's Helm", art: "a/a4/Glorious_Hero's_Helm_concept_art.jpg", x: 56, desc: glorious("helm") },
    {
      at: 20, name: "Prestige Dye: Versus Black", art: "a/a1/Prestige_Dye-_Versus_Black_concept_art.jpg",
      desc: "The deepest shade of black dye, handcrafted by the most devoted artisans. Use when you want to fade into the shadows.",
    },
  ],
  wvw: [
    { at: 4, name: "Triumphant Hero's Inner Armor", art: "0/05/Triumphant_Hero's_Inner_Armor_concept_art.jpg", x: 54, desc: triumphant("inner armor") },
    { at: 8, name: "Triumphant Hero's Outer Armor", art: "a/ab/Triumphant_Hero's_Outer_Armor_concept_art.jpg", x: 54, desc: triumphant("outer armor") },
    {
      at: 12, name: "Conqueror's Eye Patch", art: "b/b0/Conqueror's_Eye_Patch_concept_art.jpg", x: 62,
      desc: "War is never easy. When the cost of victory means you must leave a part of yourself behind, let this patch remind you of what was lost.",
    },
    { at: 16, name: "Triumphant Hero's Helm", art: "9/9a/Triumphant_Hero's_Helm_concept_art.jpg", x: 54, desc: triumphant("helm") },
    {
      at: 20, name: "Prestige Dye: Stonemist Gray", art: "9/9b/Prestige_Dye-_Stonemist_Gray_concept_art.jpg",
      desc: "Dye evoking the proud walls of a faraway fortress. Use to show that you can stand against any conquest.",
    },
  ],
};

/** Reward tracks by set key (src/lib/objectives.ts), in the order they're earned. */
export const TRACKS: Record<string, TrackReward[]> = Object.fromEntries(
  Object.entries(DEFS).map(([key, list]) => [key, list.map((r) => ({ ...r, id: slug(r.name) }))]),
);
