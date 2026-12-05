/** Icons from the GW2 render service. Paths are "<signature>/<file id>". */
const RENDER = "https://render.guildwars2.com/file/";

export const ic = (path?: string) => (path ? `${RENDER}${path}.png` : "");

export const ICON = {
  coinGold: "090A980A96D39FD36FBB004903644C6DBEFB1FFB/156904",
  coinSilver: "E5A2197D78ECE4AE0349C8B3710D033D22DB0DA6/156907",
  coinCopper: "6CF8F96A3299CFC75D5CC90617C3C70331A1EF0E/156902",
  // map icons from /v2/files
  bank: "B497533A51E879284D029DD10A2CDE23D04F6A4D/102494",
  tp: "1608A16AF9B0EEE466699380AA30F54A36A0EEDA/102496",
  vendor: "061298EB40D97DEC6C73F7631BE2393ECAB50B4E/240662",
  forge: "0A294B967DFAF499263F0EE76163566543EEC470/866143",
  fest: "FCC165DB616D50C24812E74914B02D45E10B5A9F/1013044",
  gem: "086CF7BC17BC0106A4B15F61213EDB68A2A874AB/502064",
  vista: "A2C16AF497BA3A0903A0499FFBAF531477566F10/358415",
  complete: "5A4E663071250EC72668C09E3C082E595A380BF7/528724",
  poi: "25B230711176AB5728E86F5FC5F0BFAE48B32F6E/97461",
  heropoint: "B4EC6BB3FDBC42557C3CAE0CAA9E57EBF9E462E3/156626",
  story: "540BA9BB6662A5154BD13306A1AEAD6219F95361/102369",
  // achievement category icons
  hero: "CD94B9A33CD82E9C7BBE59ADB051CE7CE00929AC/42679",
  collections: "109A0AE76FCA3EBC03039BA668B90142CAB0DDA2/866109",
  wvw: "2BBA251A24A2C1A0A305D561580449AF5B55F54F/338457",
  pvp: "7F4E2835316DE912B1493CCF500A9D5CF4A83B4A/42676",
  // items
  claimTicket: "0E779D50EB0C0C78DDF47AD2000F22667418485A/1423779",
  twilight: "CE3AF0B7B9BB6244726779F5B6A930541BA6C15F/456031",
  miniLlama: "046CCFBB2A9AFF53A9C3FFE9BD5D90C7F805B912/831435",
} as const;

/** Name colours by rarity index, tuned for dark panels. */
export const RARITY_COLOR = ["#aaaaaa", "#ffffff", "#62a4da", "#3aae27", "#fcd00b", "#ffa405", "#fb3e8d", "#a855e0"];

export const wikiUrl = (page: string) => `https://wiki.guildwars2.com/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}`;

/** In-game chat link for an item, e.g. [&AgH1WQAA]. */
export function chatLink(itemId: number): string {
  const bytes = [2, 1, itemId & 255, (itemId >> 8) & 255, (itemId >> 16) & 255, 0];
  return `[&${btoa(String.fromCharCode(...bytes))}]`;
}
