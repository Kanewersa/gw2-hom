<script lang="ts">
  /**
   * A set's reward track, like the top of the in-game panel: slanted reward art in a strip that scrolls sideways, and a
   * bar with one segment per objective and a marker at each reward.
   */
  import { onMount } from "svelte";
  import { artUrl, REWARD_BOX, type TrackReward } from "../lib/rewards.ts";
  import { reducedMotion } from "../lib/motion.ts";

  interface Props {
    rewards: TrackReward[];
    /** Objectives complete in the set. */
    done: number;
    /** What the objectives are called in the tooltip ("Fundamentals objectives"). */
    what: string;
  }
  let { rewards, done, what }: Props = $props();

  const max = $derived(rewards.at(-1)?.at ?? 1);
  const unlocked = (r: TrackReward) => done >= r.at;

  let scroller = $state<HTMLDivElement>();
  let canLeft = $state(false);
  let canRight = $state(false);

  function measure() {
    if (!scroller) return;
    canLeft = scroller.scrollLeft > 2;
    canRight = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2;
  }

  function page(dir: number) {
    scroller?.scrollBy({ left: dir * scroller.clientWidth * 0.75, behavior: reducedMotion() ? "auto" : "smooth" });
  }

  /** Vertical wheel scrolls the strip sideways, as the in-game panel does. */
  function wheel(e: WheelEvent) {
    if (!scroller || Math.abs(e.deltaX) > Math.abs(e.deltaY) || (!canLeft && e.deltaY < 0) || (!canRight && e.deltaY > 0)) return;
    e.preventDefault();
    scroller.scrollLeft += e.deltaY;
  }

  // Start at the next reward to work towards.
  onMount(() => {
    const next = rewards.findIndex((r) => !unlocked(r));
    const tile = scroller?.children[next < 0 ? rewards.length - 1 : next] as HTMLElement | undefined;
    if (scroller && tile) scroller.scrollLeft = tile.offsetLeft - (scroller.clientWidth - tile.offsetWidth) / 2;
    measure();
    const ro = new ResizeObserver(measure);
    if (scroller) ro.observe(scroller);
    return () => ro.disconnect();
  });
</script>

<div class="track">
  <div class="strip">
    <div class="tiles" role="list" bind:this={scroller} onscroll={measure} onwheel={wheel}>
      {#each rewards as r, i (r.id)}
        {@const on = unlocked(r)}
        <div class="tile" class:on role="listitem" style="--i: {i}" title="{r.name}&#10;{r.desc}&#10;&#10;Guild Wars 3 reward for {r.at} {what}.">
          <span class="art">
            <img
              src={artUrl(r.art ?? REWARD_BOX, 480)} srcset="{artUrl(r.art ?? REWARD_BOX, 480)} 480w, {artUrl(r.art ?? REWARD_BOX, 800)} 800w"
              sizes="(max-width: 760px) 200px, 360px" alt="" loading="lazy" decoding="async" style="object-position: {r.x ?? 50}% 45%"
            />
          </span>
          <span class="at">{r.at}</span>
          <span class="cap">
            <span class="nm">{r.name}</span>
            <span class="st">
              {#if on}
                <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5l2.6 2.6L10 3.4" /></svg>Unlocked
              {:else}
                {r.at - done} more to go
              {/if}
            </span>
          </span>
        </div>
      {/each}
    </div>
    {#if canLeft}
      <button type="button" class="arrow left" aria-label="Previous rewards" onclick={() => page(-1)}><svg viewBox="0 0 20 40"><path d="M17 3L4 20l13 17" /></svg></button>
    {/if}
    {#if canRight}
      <button type="button" class="arrow right" aria-label="More rewards" onclick={() => page(1)}><svg viewBox="0 0 20 40"><path d="M3 3l13 17L3 37" /></svg></button>
    {/if}
  </div>

  <div class="bar" role="img" aria-label="{Math.min(done, max)} of {max} {what}">
    {#each { length: max }, i}
      <i class:on={i < done}></i>
    {/each}
    {#each rewards as r (r.id)}
      <span class="mark" class:on={unlocked(r)} style="left: {(100 * r.at) / max}%"></span>
    {/each}
  </div>
</div>

<style>
  .track {
    --h: 10.5rem; --w: 14.5rem; --skew: 9deg;
    /* How far a corner leans out of the tile's box: tan(9deg) * h / 2. */
    --lean: calc(var(--h) * .0792);
    flex: none; background: #0c0d0e; border-bottom: 1px solid var(--gap); box-shadow: inset 0 -1px 0 rgba(255, 255, 255, .03);
  }
  .strip { position: relative; }
  .tiles {
    display: flex; gap: .3rem; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity;
    padding: .45rem calc(var(--lean) + .6rem) .4rem; scrollbar-width: none;
  }
  .tiles::-webkit-scrollbar { display: none; }

  /* At least --w wide; wider while the strip has room, centred when even that leaves some. */
  .tile {
    position: relative; flex: 1 0 var(--w); max-width: calc(var(--w) * 1.55); height: var(--h); overflow: hidden;
    scroll-snap-align: center; transform: skewX(calc(-1 * var(--skew)));
    background: #2a2b2d; border: 1px solid #000; box-shadow: 0 1px 0 #000;
    animation: tile-in .4s cubic-bezier(.2, .7, .2, 1) backwards; animation-delay: calc(var(--i) * 45ms);
  }
  .tile:first-child { margin-left: auto; }
  .tile:last-child { margin-right: auto; }
  @keyframes tile-in { from { opacity: 0; transform: skewX(calc(-1 * var(--skew))) translateY(.5rem); } }
  /* The frame, over the art. */
  .tile::after {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .14), inset 0 0 1.6rem rgba(0, 0, 0, .5);
  }
  .tile.on::after { box-shadow: inset 0 0 0 1px rgba(234, 215, 161, .65), inset 0 0 1.4rem rgba(0, 0, 0, .35); }

  /* Unskewed and wider than the tile, so the art fills the slanted corners. */
  .art { position: absolute; inset: 0 calc(-1 * var(--lean) - 1px); transform: skewX(var(--skew)); }
  /* The art is bright on a pale ground: toned down to sit in the dark panel. Still locked: a warm grey. */
  .art img {
    width: 100%; height: 100%; object-fit: cover; transform: scale(1.06);
    filter: grayscale(.8) sepia(.25) brightness(.52); transition: transform .35s ease-out, filter .25s;
  }
  .tile:hover .art img { transform: scale(1.11); filter: grayscale(.3) sepia(.1) brightness(.78); }
  .tile.on .art img { filter: brightness(.9); }

  .at {
    position: absolute; top: .4rem; left: calc(var(--lean) + .45rem); transform: skewX(var(--skew));
    min-width: 1.5rem; padding: .05rem .35rem; text-align: center; font-size: .75rem;
    color: var(--muted); background: rgba(8, 8, 9, .82); border: 1px solid #4b4c4f;
  }
  .on .at { color: #1a1508; background: linear-gradient(180deg, #f0d48a, #c9a24f); border-color: #000; }

  .cap {
    position: absolute; left: -1px; right: -1px; bottom: 0; padding: .3rem calc(var(--lean) + .55rem) .35rem;
    display: flex; flex-direction: column; align-items: center; gap: .05rem; text-align: center;
    background: linear-gradient(180deg, rgba(10, 10, 11, .55), rgba(10, 10, 11, .9)); border-top: 1px solid rgba(0, 0, 0, .6);
  }
  .cap > * { transform: skewX(var(--skew)); max-width: 100%; }
  .nm { color: var(--text); font-size: .86rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .st { font-size: .74rem; color: var(--muted); display: inline-flex; align-items: center; gap: .25rem; }
  .on .st { color: var(--cream); }
  .st svg { width: .7rem; height: .7rem; fill: none; stroke: currentColor; stroke-width: 2; }

  .arrow {
    position: absolute; top: 0; bottom: 0; width: 3rem; display: flex; align-items: center; justify-content: center;
    border: 0; padding: 0; cursor: pointer; z-index: 1;
  }
  .arrow.left { left: 0; background: linear-gradient(90deg, rgba(12, 13, 14, .9), transparent); }
  .arrow.right { right: 0; background: linear-gradient(270deg, rgba(12, 13, 14, .9), transparent); }
  .arrow svg { width: 1.2rem; height: 2.4rem; fill: none; stroke: #ece6d6; stroke-width: 3; filter: drop-shadow(0 1px 2px #000); transition: transform .15s, stroke .15s; }
  .arrow:hover svg { stroke: #fff; transform: scale(1.12); }

  .bar {
    position: relative; display: flex; gap: 2px; height: .6rem; margin: .15rem calc(var(--lean) + .6rem) .55rem;
    padding: 1px; background: #000; box-shadow: 0 0 0 1px #2c2d30;
  }
  .bar i { flex: 1; background: linear-gradient(180deg, #3d3e41, #2a2b2d); transition: background .3s; }
  .bar i.on { background: linear-gradient(180deg, #f3d27e, #c99a3c 60%, #9c7426); }
  .mark {
    position: absolute; top: 50%; width: .85rem; height: .85rem; margin: -.425rem 0 0 -.425rem;
    transform: rotate(45deg); background: #3a3b3e; border: 1px solid #000; box-shadow: 0 0 0 1px #6b6c70;
  }
  .mark:last-child { margin-left: -.85rem; }
  .mark.on { background: linear-gradient(135deg, #fff2c8, #d6a845); box-shadow: 0 0 0 1px #3b2d10, 0 0 .4rem rgba(255, 215, 120, .6); }

  @media (max-width: 760px) {
    .track { --h: 7.5rem; --w: 10.5rem; }
    .at { font-size: .7rem; }
    .nm { font-size: .78rem; }
    .st { font-size: .68rem; }
    .arrow { width: 2rem; }
  }
</style>
