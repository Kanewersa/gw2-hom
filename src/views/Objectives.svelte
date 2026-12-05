<script lang="ts">
  import { app } from "../lib/state.svelte.ts";
  import { OBJECTIVES, type Objective } from "../lib/objectives.ts";
  import { ic } from "../lib/gw2/icons.ts";
  import { reducedMotion } from "../lib/motion.ts";
  import { flip } from "svelte/animate";

  let query = $state("");
  let sort = $state<"progress" | "name">("progress");

  interface Row {
    o: Objective;
    cur: number | null;
    max: number;
    reached: number;
    done: boolean;
    frac: number;
  }

  function rowOf(o: Objective): Row {
    const max = o.tiers[o.tiers.length - 1];
    if (o.manual) {
      const done = !!app.manual[o.id];
      return { o, cur: done ? max : 0, max, reached: done ? 1 : 0, done, frac: done ? 1 : 0 };
    }
    const cur = app.account && o.progress ? o.progress(app.account) : null;
    const reached = cur === null ? 0 : o.tiers.filter((t) => cur >= t).length;
    return { o, cur, max, reached, done: reached === o.tiers.length, frac: cur === null ? 0 : Math.min(1, cur / max) };
  }

  const rows = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = OBJECTIVES.filter((o) => !q || o.name.toLowerCase().includes(q)).map(rowOf);
    return sort === "name" ? list.sort((a, b) => a.o.name.localeCompare(b.o.name)) : list.sort((a, b) => b.frac - a.frac);
  });

  const fmt = (n: number) => n.toLocaleString("en");

  function missingReason(o: Objective): string {
    if (!app.account) return "";
    return o.needs && !app.account.permissions.includes(o.needs) ? `Your API key needs the "${o.needs}" permission` : "No data";
  }
</script>

<section class="view">
  <div class="split">
    <aside class="cats">
      <div class="search">
        <input placeholder="Search..." aria-label="Search objectives" bind:value={query} />
        <svg viewBox="0 0 16 16"><circle cx="6.5" cy="6.5" r="4.5" /><path d="M10 10l4.5 4.5" /></svg>
      </div>
      <div class="cat-label">Reward Sets</div>
      <div class="cat-list">
        <button type="button" class="cat on"><span class="nm">Announced</span><span class="n">{OBJECTIVES.length}</span></button>
        <div class="cat locked">
          <svg class="lock" viewBox="0 0 22 22"><path d="M5 10V7a6 6 0 0112 0v3h1v11H4V10zm3 0h6V7a3 3 0 00-6 0z" /></svg>
          <span class="nm">More on December 8</span>
        </div>
      </div>
    </aside>

    <main class="results">
      <div class="rhead">
        <span class="burger"></span><span class="ttl">Objectives</span>
        <span class="cnt">{rows.filter((r) => r.done).length} of {rows.length} complete</span>
        <span class="grow"></span>
        <label>Sort: <select bind:value={sort}><option value="progress">Progress</option><option value="name">Name</option></select></label>
      </div>
      <div class="scroll list">
        {#each rows as r, i (r.o.id)}
          <article class="obj rise-in" class:done={r.done} style="--i: {i}" animate:flip={{ duration: reducedMotion() ? 0 : 320 }}>
            <img class="oi" src={ic(r.o.icon)} alt="" />
            <div class="body">
              <h3>{r.o.name}</h3>
              <p>{r.o.desc}</p>
              <div class="st">
                {#if r.o.manual}
                  <label class="manual"><input type="checkbox" checked={!!app.manual[r.o.id]} onchange={(e) => app.setManual(r.o.id, e.currentTarget.checked)} /> I have this</label>
                {:else if r.cur === null}
                  {#if app.account}
                    <span class="dim">{missingReason(r.o)}</span>
                  {:else}
                    <span class="dim"><button type="button" class="link" onclick={() => app.openSignIn()}>Sign in</button> to see your progress</span>
                  {/if}
                {:else if r.done}
                  <em>Complete{r.o.tiers.length > 1 ? ", all tiers" : ""}</em>
                {:else}
                  {@const next = r.o.tiers.find((t) => (r.cur ?? 0) < t) ?? r.max}
                  {#if r.o.tiers.length > 1}<span>Tier {r.reached} of {r.o.tiers.length}</span>{/if}
                  <span>{fmt(r.cur)} / {fmt(next)}{r.o.tiers.length > 1 ? " for the next tier" : ""}</span>
                {/if}
              </div>
              <div class="tiers">
                <div class="meter"><i style="width: {100 * r.frac}%"></i></div>
                {#if r.o.tiers.length > 1}
                  {#each r.o.tiers as t, i (i)}
                    <span
                      class="tick"
                      class:reached={r.cur !== null && r.cur >= t}
                      class:ann={r.o.announced === i}
                      style="left: {(100 * t) / r.max}%"
                      title="Tier {i + 1}: {fmt(t)}{r.o.announced === i ? ' (shown in the HoM announcement)' : ''}"
                    ></span>
                  {/each}
                {/if}
              </div>
              <div class="src">{r.o.source}</div>
            </div>
            <div class="side">
              {#if r.o.browse}
                <button type="button" class="btn" onclick={() => app.go(r.o.browse!)}>Browse minis</button>
              {/if}
            </div>
          </article>
        {/each}
      </div>
    </main>
  </div>
</section>

<style>
  .view { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .lock { width: 1.35rem; height: 1.35rem; fill: #57595c; }
  .list { padding: .5rem .65rem 1rem; display: grid; gap: .4rem; align-content: start; }
  .obj {
    transition: border-color .3s;
    display: grid; grid-template-columns: 4rem 1fr auto; gap: .9rem; align-items: center; padding: .65rem .9rem .75rem .65rem;
    background: var(--grain), linear-gradient(180deg, #26282b, #1f2124); border: 1px solid #0a0a0a;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .04);
  }
  .obj.done {
    background: var(--grain), radial-gradient(ellipse 50% 160% at 0% 50%, rgba(201, 150, 60, .35), transparent 70%), linear-gradient(180deg, #2c2a25, #222120);
    border-color: #6e5a2c;
  }
  .oi { width: 3.5rem; height: 3.5rem; border: 1px solid #000; box-shadow: 0 0 0 1px #4d4a44; justify-self: center; }
  h3 { margin: 0; font-weight: 400; font-size: 1.12rem; }
  p { margin: .2rem 0 .4rem; color: var(--text-2); font-size: .9rem; }
  .st { display: flex; gap: .75rem; align-items: baseline; font-size: .9rem; margin-bottom: .4rem; min-height: 1.2rem; }
  .st em { color: var(--cream); }
  .src { color: var(--muted); font-size: .75rem; margin-top: .4rem; }
  .tiers { position: relative; height: .45rem; }
  .tiers .meter { position: absolute; inset: 1px 0; }
  .tick {
    position: absolute; top: 50%; width: .56rem; height: .56rem; transform: translate(-50%, -50%) rotate(45deg);
    background: #3a3b3d; border: 1px solid #000;
  }
  .tick { transition: background-color .4s; }
  .tick.reached { background: #e9d9a8; box-shadow: 0 0 .35rem rgba(255, 232, 170, .45); }
  .tick.ann { box-shadow: 0 0 0 2px var(--gold-line); }
  .tick.ann.reached { box-shadow: 0 0 0 2px var(--gold-line), 0 0 .5rem rgba(255, 232, 170, .6); }
  @media (max-width: 760px) {
    .obj { grid-template-columns: 3rem 1fr; }
    .oi { width: 2.75rem; height: 2.75rem; }
    .side { grid-column: 2; justify-content: flex-start; min-width: 0; }
  }
  .side { min-width: 8rem; display: flex; justify-content: flex-end; }
  .manual { display: flex; align-items: center; gap: .4rem; color: var(--text-2); cursor: pointer; }
  .manual input { accent-color: #c9a24f; width: 1rem; height: 1rem; }
</style>
