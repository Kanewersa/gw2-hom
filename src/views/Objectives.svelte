<script lang="ts">
  import { app } from "../lib/state.svelte.ts";
  import { CATEGORY_SETS, SETS, apiCategory, isLocked, missingPermissions, objectivesOf, setIcon, statusOf, type Objective, type RewardSet, type Status } from "../lib/objectives.ts";
  import { ic } from "../lib/gw2/icons.ts";
  import { reducedMotion } from "../lib/motion.ts";
  import { TRACKS } from "../lib/rewards.ts";
  import RewardTrack from "../components/RewardTrack.svelte";
  import { flip } from "svelte/animate";

  const f = app.objectives;
  /**
   * Release of the Hall of Monuments: December 8. ArenaNet gave no hour; GW2 updates go live
   * around 9:00 Pacific (17:00 UTC in winter), not at midnight. From then on the API may list
   * the official objectives.
   */
  const LAUNCH = Date.parse("2026-12-08T17:00:00Z");
  const MONUMENTS = SETS[0];

  interface Row {
    o: Objective;
    s: Status;
    set: RewardSet;
    /** A Monument Mastery row opens the set it counts. */
    opens?: string;
  }

  const open = $derived(CATEGORY_SETS.filter((s) => !isLocked(s, app.data)));
  const lists = $derived(
    new Map(open.map((set) => [set.key, objectivesOf(set, app.data).map((o): Row => ({ o, s: statusOf(o, app.account, app.manual), set }))])),
  );
  const doneIn = (key: string) => lists.get(key)?.filter((r) => r.s.done).length ?? 0;

  /** The API's "Monuments: Guild Wars 2" objectives: the Monument Masteries and the rest ("Hall of Monuments: Introduction"). */
  const monumentsApi = $derived(objectivesOf(MONUMENTS, app.data));
  const masteryName = (set: RewardSet) => `Monument to ${set.name} Mastery`;

  const masteries = $derived(
    open.filter((set) => set.mastery).map((set): Row => {
      const goal = set.mastery!;
      const done = doneIn(set.key);
      const api = monumentsApi.find((o) => o.name === masteryName(set));
      const o: Objective = {
        id: `mastery-${set.key}`, set: MONUMENTS.key, name: masteryName(set), icon: set.icon, goal,
        desc: api?.desc || `Complete ${goal} achievements from the Hall of Monuments: ${set.name} category.`,
        source: "Counts the objectives complete here, tracked or ticked",
      };
      // The game's own count wins once it says done.
      const game = api && statusOf(api, app.account, {});
      return {
        o,
        s: game?.done ? game : { cur: Math.min(done, goal), goal, done: done >= goal, manual: false },
        set: MONUMENTS,
        opens: set.key,
      };
    }),
  );
  const monuments = $derived([
    ...masteries,
    ...monumentsApi
      .filter((o) => !open.some((set) => set.mastery && o.name === masteryName(set)))
      .map((o): Row => ({ o, s: statusOf(o, app.account, app.manual), set: MONUMENTS })),
  ]);

  /** Objectives of a set the game has counted for its Monument Mastery, or null when the account can't tell. */
  function countedIn(set: RewardSet): number | null {
    const api = monumentsApi.find((o) => o.name === masteryName(set))?.api;
    const progress = app.account?.achievements;
    if (!api || !progress) return null;
    const p = progress.get(api.track ?? api.id);
    return p?.done ? api.goal : p?.current ?? 0;
  }

  /** [complete, all, goal] for a set in the left column. Monuments: Guild Wars 2 has no mastery; its goal is the first reward. */
  function tally(set: RewardSet): [number, number, number] {
    if (set === MONUMENTS) return [monuments.filter((r) => r.s.done).length, monuments.length, TRACKS.monuments[0].at];
    const total = lists.get(set.key)?.length ?? 0;
    return [doneIn(set.key), total, set.mastery ?? Math.max(1, total)];
  }

  const query = $derived(f.query.trim().toLowerCase());
  const current = $derived(SETS.find((s) => s.key === f.set && !isLocked(s, app.data)) ?? MONUMENTS);
  const frac = (s: Status) => (s.cur === null ? 0 : Math.min(1, s.cur / s.goal));

  const all = $derived.by(() => {
    if (query) return [...lists.values()].flat().filter((r) => `${r.o.name} ${r.o.desc}`.toLowerCase().includes(query));
    return current === MONUMENTS ? monuments : lists.get(current.key) ?? [];
  });
  const rows = $derived.by(() => {
    const list = f.showDone ? all : all.filter((r) => !r.s.done);
    if (f.sort === "name") return [...list].sort((a, b) => a.o.name.localeCompare(b.o.name));
    // Closest to done first, complete ones last.
    if (f.sort === "progress") return [...list].sort((a, b) => (b.s.done ? -1 : frac(b.s)) - (a.s.done ? -1 : frac(a.s)));
    return list;
  });
  const hidden = $derived(all.length - rows.length);

  /** The selected set's reward track; none while searching across sets. */
  const track = $derived(query ? undefined : TRACKS[current.key]);
  /** Complete objectives for the track. The game may have counted some this page doesn't know are done (not ticked). */
  const trackDone = $derived(Math.max(tally(current)[0], countedIn(current) ?? 0));
  const nextReward = $derived(track?.find((r) => r.at > trackDone));
  const soon = $derived(!query && current.comingSoon && !apiCategory(current, app.data) ? current.comingSoon : 0);

  // After release, offer to load the official list until the game data has it.
  const live = Date.now() >= LAUNCH;
  const hasApi = $derived(!!app.data.hom?.length);
  const checkedAfterLaunch = $derived(Date.parse(app.data.generated) >= LAUNCH);

  const fmt = (n: number) => n.toLocaleString("en");
  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  function pick(key: string) {
    f.set = key;
    f.query = "";
  }

  function noData(o: Objective): string {
    if (!app.account) return "";
    const missing = missingPermissions(o, app.account);
    return missing.length ? `Your API key needs the ${missing.map((p) => `"${p}"`).join(" and ")} permission` : "No data";
  }
</script>

<section class="view">
  {#if track}
    {#key current.key}
      <RewardTrack
        rewards={track} done={trackDone}
        what={current === MONUMENTS ? "Monuments: Guild Wars 2 objectives" : `${current.name} objectives`}
      />
    {/key}
  {/if}
  <div class="split">
    <aside class="cats">
      <div class="search">
        <input placeholder="Search..." aria-label="Search objectives" bind:value={f.query} />
        <svg viewBox="0 0 16 16"><circle cx="6.5" cy="6.5" r="4.5" /><path d="M10 10l4.5 4.5" /></svg>
      </div>
      <div class="cat-label">Reward Sets</div>
      <div class="cat-list">
        {#each SETS as set (set.key)}
          {#if isLocked(set, app.data)}
            <div class="cat set locked" title="Comes in a later release">
              <svg class="lock" viewBox="0 0 22 22"><path d="M5 10V7a6 6 0 0112 0v3h1v11H4V10zm3 0h6V7a3 3 0 00-6 0z" /></svg>
              <span class="nm">{set.name}</span>
            </div>
          {:else}
            {@const [done, total, goal] = tally(set)}
            <button type="button" class="cat set" class:on={!query && current === set} onclick={() => pick(set.key)}>
              <img src={ic(setIcon(set, app.data))} alt="" />
              <span class="nmw">
                <span class="nm">{set.name}</span>
                <span class="bar" title="{done} of {goal}{set.mastery ? ` for the Monument to ${set.name} Mastery` : ''}"><i style="width: {Math.min(100, (100 * done) / goal)}%"></i></span>
              </span>
              <span class="n">{done}/{total}</span>
            </button>
          {/if}
        {/each}
      </div>
    </aside>

    <main class="results">
      <div class="rhead">
        <span class="burger"></span><span class="ttl">Objectives</span><span class="pipe"></span>
        <span class="ttl">{query ? "Search" : current.name}</span>
        <span class="grow"></span>
        {#if query}
          <span class="goal">{all.length} found</span>
        {:else if track}
          <span class="goal">{nextReward ? `Complete any ${nextReward.at - trackDone} for your next reward` : "Every reward unlocked"}</span>
        {:else if current.mastery}
          <span class="goal">{Math.min(doneIn(current.key), current.mastery)} of {current.mastery} for the Monument to {current.name} Mastery</span>
        {/if}
      </div>
      <div class="rtools">
        <label>Sort:
          <select bind:value={f.sort}>
            <option value="default">Default Order</option><option value="progress">Progress</option><option value="name">Name</option>
          </select>
        </label>
        <span class="grow"></span>
        {#if hidden}<span class="dim small">{hidden} complete hidden</span>{/if}
        <label class="check"><input type="checkbox" bind:checked={f.showDone} /> Show completed</label>
      </div>

      <div class="scroll list">
        {#if live && !hasApi && !query}
          <div class="notice rise-in">
            {#if app.dataProgress}
              Updating game data: {app.dataProgress}…
            {:else if checkedAfterLaunch}
              At the last update ({when(app.data.generated)}) the API didn't list the Hall of Monuments objectives yet.
              <button type="button" class="link" onclick={() => app.updateData()}>Check again</button>
            {:else}
              The Hall of Monuments is out.
              <button type="button" class="link" onclick={() => app.updateData()}>Update game data</button>
              to load the official objectives and their progress, if the API lists them.
            {/if}
            {#if app.dataError}<span class="bad">{app.dataError}</span>{/if}
          </div>
        {/if}
        {#key `${current.key}|${query ? "q" : ""}`}
          {#each rows as r, i (r.o.id)}
            {@const s = r.s}
            <article class="obj rise-in" class:done={s.done} style="--i: {Math.min(i, 14)}" animate:flip={{ duration: reducedMotion() ? 0 : 320 }}>
              <img class="oi" src={ic(r.o.icon)} alt="" />
              <div class="body">
                <h3>{r.o.name}{#if r.o.unlisted}<span class="tag">Not in the API yet</span>{/if}</h3>
                <p>{r.o.desc}</p>
                <div class="st">
                  {#if s.manual}
                    <label class="manual"><input type="checkbox" checked={s.done} onchange={(e) => app.setManual(r.o.id, e.currentTarget.checked)} /> Done</label>
                  {:else if s.cur === null}
                    {#if app.account}
                      <span class="dim">{noData(r.o)}</span>
                    {:else}
                      <span class="dim"><button type="button" class="link" onclick={() => app.openSignIn()}>Sign in</button> to see your progress</span>
                    {/if}
                  {:else if s.done}
                    <em>Complete</em>
                    {#if s.goal > 1}<span class="dim">{fmt(s.cur)} / {fmt(s.goal)}</span>{/if}
                    {#if s.unclaimed}<span class="dim">Reward not claimed yet</span>{/if}
                  {:else if s.goal > 1}
                    <span>{fmt(s.cur)} / {fmt(s.goal)}</span>
                  {:else}
                    <span class="dim">Not yet</span>
                  {/if}
                </div>
                <div class="meter"><i style="width: {100 * frac(s)}%"></i></div>
                <div class="src">{query ? `${r.set.name} · ` : ""}{r.o.source}</div>
              </div>
              <div class="side">
                {#if r.opens}
                  <button type="button" class="btn" onclick={() => pick(r.opens!)}>View objectives</button>
                {:else if r.o.browse}
                  <button type="button" class="btn" onclick={() => app.go(r.o.browse!)}>Browse minis</button>
                {/if}
              </div>
            </article>
          {:else}
            {#if !soon}
              <div class="empty rise-in">{query ? "No objective matches your search." : "All complete."}</div>
            {/if}
          {/each}
          {#if soon}
            <article class="obj soon rise-in" style="--i: {Math.min(rows.length, 14)}">
              <svg class="oi lock" viewBox="0 0 22 22"><path d="M5 10V7a6 6 0 0112 0v3h1v11H4V10zm3 0h6V7a3 3 0 00-6 0z" /></svg>
              <div class="body">
                <h3>Coming Soon</h3>
                <p>{soon} more objectives, not revealed yet.{current.note ? ` ${current.note}` : ""}</p>
              </div>
              <div class="side"></div>
            </article>
          {/if}
        {/key}
      </div>
    </main>
  </div>
</section>

<style>
  .view { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .lock { width: 1.6rem; height: 1.6rem; fill: #57595c; flex: none; }

  .cat.set { height: 3rem; }
  .nmw { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .3rem; }
  .bar { height: 2px; background: #3a3b3d; box-shadow: 0 1px 0 #000; }
  .bar i { display: block; height: 100%; background: #ece8de; box-shadow: 0 0 .3rem rgba(255, 240, 200, .5); transition: width .5s ease-out; }

  .pipe { width: 1px; height: 1.2rem; background: #6d6f73; }
  .goal { color: #e6b450; font-size: .95rem; }
  .rtools {
    flex: none; display: flex; align-items: center; gap: .75rem; padding: .3rem .75rem; min-height: 2.3rem;
    background: #1b1d20; border-bottom: 1px solid var(--gap); flex-wrap: wrap;
  }
  .rtools label { color: var(--text-2); font-size: .9rem; display: flex; align-items: center; gap: .4rem; }
  .check { cursor: pointer; }
  .check input, .manual input { accent-color: #c9a24f; width: 1rem; height: 1rem; }
  .small { font-size: .8rem; }

  .notice {
    padding: .55rem .8rem; font-size: .9rem; color: var(--text-2);
    background: rgba(201, 150, 60, .1); border: 1px solid #6e5a2c;
  }
  .notice .bad { margin-left: .5rem; }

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
  .obj.soon { opacity: .7; }
  .obj.soon h3 { color: var(--muted); }
  .oi { width: 3.5rem; height: 3.5rem; border: 1px solid #000; box-shadow: 0 0 0 1px #4d4a44; justify-self: center; }
  .oi.lock { border: 0; box-shadow: none; padding: .7rem; background: #151617; }
  h3 { margin: 0; font-weight: 400; font-size: 1.12rem; }
  .tag {
    margin-left: .6rem; padding: 0 .4rem; vertical-align: .12rem; white-space: nowrap;
    font-size: .7rem; letter-spacing: .03em; color: #c9a24f; border: 1px solid #6e5a2c;
  }
  p { margin: .2rem 0 .4rem; color: var(--text-2); font-size: .9rem; white-space: pre-line; }
  .st { display: flex; gap: .75rem; align-items: baseline; font-size: .9rem; margin-bottom: .4rem; min-height: 1.2rem; }
  .st em { color: var(--cream); }
  .src { color: var(--muted); font-size: .75rem; margin-top: .4rem; }
  .side { min-width: 8rem; display: flex; justify-content: flex-end; }
  .manual { display: flex; align-items: center; gap: .4rem; color: var(--text-2); cursor: pointer; }

  @media (max-width: 760px) {
    .obj { grid-template-columns: 3rem 1fr; }
    .oi { width: 2.75rem; height: 2.75rem; }
    .side { grid-column: 2; justify-content: flex-start; min-width: 0; }
    .side:empty { display: none; }
  }
</style>
