/**
 * The panel texture: soft light clouds plus fine dark grain, drawn once into a bitmap tile.
 * It used to be an SVG turbulence filter, which browsers re-render on repaints and which made scrolling lag.
 */
const SIZE = 512;

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value noise in 0..1 with `cells` lattice cells across the tile, so it wraps without a seam. */
function noise(x: number, y: number, cells: number, seed: number): number {
  const fx = (x / SIZE) * cells;
  const fy = (y / SIZE) * cells;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x1 = (x0 + 1) % cells;
  const y1 = (y0 + 1) % cells;
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

const OCTAVES = [
  [5, 1],
  [10, 0.5],
  [20, 0.25],
  [40, 0.125],
] as const;
const AMP_SUM = OCTAVES.reduce((s, [, a]) => s + a, 0);

/** Draws the tile and sets it as the CSS variable --grain. Takes a few tens of milliseconds, once. */
export async function installGrain(): Promise<void> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.createImageData(SIZE, SIZE);
  const px = img.data;
  let seed = 7;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let cloud = 0;
      for (const [cells, amp] of OCTAVES) cloud += amp * noise(x, y, cells, cells);
      const light = 0.075 * (0.5 + (cloud / AMP_SUM - 0.5) * 1.6); // white, faint
      const dark = 0.32 * (0.5 + (rand() - 0.5) * 0.55); // black, per pixel
      const alpha = dark + light * (1 - dark);
      const i = (y * SIZE + x) * 4;
      const v = alpha ? Math.round((255 * light * (1 - dark)) / alpha) : 0;
      px[i] = px[i + 1] = px[i + 2] = v;
      px[i + 3] = Math.round(255 * alpha);
    }
  }
  ctx.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (blob) document.documentElement.style.setProperty("--grain", `url(${URL.createObjectURL(blob)})`);
}
