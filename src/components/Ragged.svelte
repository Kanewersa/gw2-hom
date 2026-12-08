<script lang="ts">
  /**
   * A torn-paper edge: a filled path with a noisy outline, sized to this element's box.
   * The path is only rebuilt when the box resizes, so it costs nothing while scrolling.
   */
  let { amp = 8, seed = 1, fill, opacity = 1, class: cls = "" }: {
    amp?: number; seed?: number; fill: string; opacity?: number; class?: string;
  } = $props();

  let w = $state(0);
  let h = $state(0);

  function rnd(i: number): number {
    let x = Math.imul(i ^ Math.imul(seed, 0x9e3779b1), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return (((x ^ (x >>> 16)) >>> 0) / 4294967296) * 2 - 1;
  }
  /** Smooth 1D noise in -1..1 along the outline, `wave` pixels between control points. */
  function wobble(t: number, wave: number, salt: number): number {
    const f = t / wave;
    const i = Math.floor(f);
    const s = f - i;
    const k = s * s * (3 - 2 * s);
    return rnd(i * 4 + salt) * (1 - k) + rnd((i + 1) * 4 + salt) * k;
  }
  const edge = (t: number) => 0.62 * wobble(t, 34, 1) + 0.28 * wobble(t, 11, 2) + 0.1 * wobble(t, 4, 3);

  const d = $derived.by(() => {
    if (w < 4 * amp || h < 4 * amp) return "";
    const pts: string[] = [];
    let run = 0;
    const side = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number) => {
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.round(len / 5));
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const off = amp * edge(run + len * t);
        pts.push(`${(ax + (bx - ax) * t + nx * off).toFixed(1)} ${(ay + (by - ay) * t + ny * off).toFixed(1)}`);
      }
      run += len;
    };
    const [l, t, r, b] = [amp, amp, w - amp, h - amp];
    side(l, t, r, t, 0, -1);
    side(r, t, r, b, 1, 0);
    side(r, b, l, b, 0, 1);
    side(l, b, l, t, -1, 0);
    return `M${pts.join("L")}Z`;
  });
</script>

<div class="ragged {cls}" bind:clientWidth={w} bind:clientHeight={h} aria-hidden="true">
  {#if d}<svg width={w} height={h}><path {d} {fill} {opacity} /></svg>{/if}
</div>

<style>
  /* No contain: layout or paint (strict has both). With either, Firefox's partial repaint sometimes dropped
     everything else in the frame once a hover transition ended, until something else repainted. */
  .ragged { position: absolute; z-index: -1; pointer-events: none; }
  svg { display: block; }
</style>
