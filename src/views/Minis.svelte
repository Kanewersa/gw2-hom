<script module lang="ts">
  import { Tween } from "svelte/motion";
  import { cubicOut } from "svelte/easing";

  /** The big "unlocked" number counts up when the account first loads, not on every visit to the tab. */
  const ownedShown = new Tween(0, { duration: 900, easing: cubicOut });
</script>

<script lang="ts">
  import { app } from "../lib/state.svelte.ts";
  import { reducedMotion, reveal } from "../lib/motion.ts";
  import { ICON, ic } from "../lib/gw2/icons.ts";
  import { GOAL, SOURCES, Wallet, currencyIcon, currencyLabel, liveOffers, sortOptions, sortViews, viewOf, type MiniView, type Show, type Sort, type SourceFilter } from "../lib/minis.ts";
  import Coins from "../components/Coins.svelte";
  import MiniRow from "../components/MiniRow.svelte";

  const f = app.minis;
  const CURRENCIES_SHOWN = 7;
  /** Rows rendered at first; more are added as you scroll. Rendering all ~1000 made the tab slow to open. */
  const PAGE = 40;

  const hasOwned = $derived(!!app.account?.minis);
  const wallet = $derived(new Wallet(app.account, app.data.currencies));
  const views = $derived(app.data.minis.map((m) => viewOf(m, app.data, app.prices, app.account)));
  const owned = $derived(views.filter((v) => v.owned).length);
  const missing = $derived(views.filter((v) => !v.owned));
  const show = $derived(hasOwned ? f.show : "all");

  const base = $derived.by(() => {
    const q = f.query.trim().toLowerCase();
    return views.filter((v) => (show === "all" || (show === "owned") === v.owned) && (!q || v.mini.name.toLowerCase().includes(q)));
  });

  const counts = $derived.by(() => {
    const c = new Map<SourceFilter, number>([["all", base.length]]);
    for (const v of base) for (const s of v.sources) c.set(s, (c.get(s) ?? 0) + 1);
    return c;
  });

  const vendorCurrencies = $derived.by(() => {
    const per = new Map<string, Set<number>>();
    for (const v of base) for (const o of liveOffers(v.mini, "vendor")) for (const [, cur] of o.cost) {
      per.set(cur, (per.get(cur) ?? new Set()).add(v.mini.id));
    }
    return [...per].map(([cur, ids]) => ({ cur, n: ids.size })).sort((a, b) => b.n - a.n);
  });

  const sorts = $derived(sortOptions(f.source, { wallet, account: app.account, currency: f.source === "vendor" ? f.currency : null }));
  const sort = $derived(sorts.find((o) => o.key === f.sorts[f.source]) ?? sorts[0]);

  const list = $derived.by(() => {
    let l = f.source === "all" ? base : base.filter((v) => v.sources.includes(f.source as never));
    if (f.source === "vendor" && f.currency) l = l.filter((v) => liveOffers(v.mini, "vendor", f.currency).length);
    return sortViews(l, sort);
  });

  /** Rows per heading, when the sort groups them (festivals). */
  const groupSizes = $derived.by(() => {
    const n = new Map<string, number>();
    if (sort.group) for (const v of list) { const g = sort.group(v); n.set(g, (n.get(g) ?? 0) + 1); }
    return n;
  });
  const priceCurrency = $derived(f.source === "vendor" ? f.currency : sort.currency ?? null);

  // Each filter change starts a fresh list (with its fade-in) at the top.
  const listKey = $derived(`${f.source}|${f.currency}|${show}|${sort.key}`);
  let more = $state({ key: "", n: PAGE });
  const limit = $derived(more.key === listKey ? more.n : PAGE);
  const shown = $derived(list.slice(0, limit));
  let scroller = $state<HTMLElement>();

  $effect(() => {
    void listKey;
    scroller?.scrollTo({ top: 0 });
  });

  /** Adds the next page when the end of the list comes within ~2 screens. */
  function loadMore(node: HTMLElement) {
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) more = { key: listKey, n: limit + PAGE };
    }, { root: scroller, rootMargin: "0px 0px 1200px 0px" });
    io.observe(node);
    return () => io.disconnect();
  }

  $effect(() => {
    if (hasOwned) void ownedShown.set(owned, { duration: reducedMotion() ? 0 : 900 });
    else void ownedShown.set(0, { duration: 0 });
  });

  // Summary tiles.
  const need = $derived(Math.max(0, GOAL - owned));
  const cheapest = $derived.by(() => {
    const priced = missing.filter((v) => v.gold !== null).map((v) => v.gold!).sort((a, b) => a - b).slice(0, need);
    return { n: priced.length, total: priced.reduce((a, b) => a + b, 0) };
  });
  // Vendor offers only, so the number matches the top of the Vendors list the tile opens.
  const affordable = $derived(missing.filter((v) => liveOffers(v.mini, "vendor").some((o) => wallet.affords(o))).length);
  const inBank = $derived(missing.filter((v) => v.stash).length);
  const festival = $derived(missing.filter((v) => v.sources.includes("fest")).length);

  function pick(source: SourceFilter, currency: string | null = null) {
    f.source = source;
    f.currency = currency;
    f.open = null;
  }
  /** A summary tile opens its source in the order that answers the tile; no `sort` means the source's default. */
  function tile(source: SourceFilter, sort?: Sort) {
    pick(source);
    f.sorts[source] = sort;
    if (hasOwned) f.show = "missing";
  }

  const label = $derived(f.currency ? `Vendors: ${currencyLabel(f.currency)}` : SOURCES.find((s) => s.key === f.source)?.label ?? "");
  const shownCurrencies = $derived(f.allCurrencies ? vendorCurrencies : vendorCurrencies.slice(0, CURRENCIES_SHOWN));
  const rowKey = (v: MiniView) => v.mini.id;
</script>

<section class="view">
  <div class="band">
    <div class="total">
      <img src={ic(ICON.miniLlama)} alt="" />
      <div>
        {#if hasOwned}
          <div class="big">{Math.round(ownedShown.current)} <small>/ {GOAL}</small></div>
          <div>Miniatures unlocked</div>
          <div class="meter"><i style="width: {Math.min(100, (100 * owned) / GOAL)}%"></i></div>
        {:else}
          <div class="big">{app.data.minis.length}</div>
          <div>Miniatures in the game</div>
          <div class="dim small">Sign in to see which you have</div>
        {/if}
      </div>
    </div>
    <div class="tiles">
      {#if hasOwned}
        <button type="button" class="tile" onclick={() => tile("all")}>
          <img src={ic(ICON.tp)} alt="" />
          {#if need}
            <div><div class="t">Cheapest {cheapest.n} to reach {GOAL}</div><div class="v"><Coins copper={Math.round(cheapest.total / 10000) * 10000} /></div></div>
          {:else}
            <div><div class="t">Miniature Aficionado</div><div class="v ok">Done</div></div>
          {/if}
        </button>
      {:else}
        <button type="button" class="tile" onclick={() => app.openSignIn()}>
          <img src={ic(ICON.bank)} alt="" />
          <div><div class="t">See what you're missing</div><div class="v">Sign in</div></div>
        </button>
      {/if}
      <button type="button" class="tile" onclick={() => tile("vendor", wallet.known ? "afford" : undefined)}>
        <img src={ic(ICON.vendor)} alt="" />
        {#if app.account?.wallet}
          <div><div class="t">Vendor minis you can afford</div><div class="v">{affordable}</div></div>
        {:else}
          <div><div class="t">Minis sold by vendors</div><div class="v">{counts.get("vendor") ?? 0}</div></div>
        {/if}
      </button>
      {#if inBank}
        <button type="button" class="tile" onclick={() => tile("bank")}>
          <img src={ic(ICON.bank)} alt="" />
          <div><div class="t">Waiting in your bank or bags</div><div class="v">{inBank}</div></div>
        </button>
      {:else}
        <button type="button" class="tile" onclick={() => tile("fest")}>
          <img src={ic(ICON.fest)} alt="" />
          <div><div class="t">Festival minis · Wintersday from Dec 8</div><div class="v">{festival}</div></div>
        </button>
      {/if}
    </div>
  </div>

  <div class="split">
    <aside class="cats">
      <div class="search">
        <input placeholder="Search..." aria-label="Search miniatures" bind:value={f.query} />
        <svg viewBox="0 0 16 16"><circle cx="6.5" cy="6.5" r="4.5" /><path d="M10 10l4.5 4.5" /></svg>
      </div>
      <div class="cat-label">Sources</div>
      <div class="cat-list">
        {#each SOURCES as s (s.key)}
          {@const n = counts.get(s.key) ?? 0}
          {#if n || s.key === "all" || f.source === s.key}
            <button type="button" class="cat" class:on={f.source === s.key && !f.currency} onclick={() => pick(s.key)}>
              <img src={ic(s.icon)} alt="" /><span class="nm">{s.label}</span><span class="n">{n}</span>
              {#if s.key === "vendor"}<span class="tri" class:open={f.source === "vendor"}></span>{/if}
            </button>
            {#if s.key === "vendor" && f.source === "vendor"}
              <div class="subs" transition:reveal={{ duration: 220 }}>
                {#each shownCurrencies as c (c.cur)}
                  <button type="button" class="cat sub" class:on={f.currency === c.cur} onclick={() => pick("vendor", f.currency === c.cur ? null : c.cur)}>
                    <img src={ic(currencyIcon(c.cur, app.data.currencies))} alt="" /><span class="nm">{currencyLabel(c.cur)}</span><span class="n">{c.n}</span>
                  </button>
                {/each}
                {#if vendorCurrencies.length > CURRENCIES_SHOWN}
                  <button type="button" class="cat more" onclick={() => (f.allCurrencies = !f.allCurrencies)}>
                    {f.allCurrencies ? "Fewer currencies" : `All ${vendorCurrencies.length} currencies…`}
                  </button>
                {/if}
              </div>
            {/if}
          {/if}
        {/each}
      </div>
    </aside>

    <main class="results">
      <div class="rhead">
        <span class="burger"></span><span class="ttl">{label}</span>
        <span class="cnt">{list.length} {show === "owned" ? "unlocked" : show === "missing" ? "missing" : "miniatures"}</span>
        <span class="grow"></span>
        <label>Show:
          <select value={show} onchange={(e) => (f.show = e.currentTarget.value as Show)} disabled={!hasOwned} title={hasOwned ? "" : "Sign in first"}>
            <option value="missing">Missing</option><option value="owned">Unlocked</option><option value="all">All</option>
          </select>
        </label>
        <label>Sort:
          <select value={sort.key} onchange={(e) => (f.sorts[f.source] = e.currentTarget.value as Sort)}>
            {#each sorts as o (o.key)}<option value={o.key}>{o.label}</option>{/each}
          </select>
        </label>
      </div>
      <div class="scroll rows" bind:this={scroller}>
        {#key listKey}
          {#each shown as v, i (rowKey(v))}
            {@const g = sort.group?.(v)}
            {#if g && (i === 0 || sort.group?.(shown[i - 1]) !== g)}
              <div class="group" class:rise-in={i < 20} style="--i: {Math.min(i, 14)}">{g}<span class="n">{groupSizes.get(g)}</span></div>
            {/if}
            <MiniRow view={v} index={i} {wallet} source={f.source} currency={priceCurrency} open={f.open === v.mini.id}
              ontoggle={() => (f.open = f.open === v.mini.id ? null : v.mini.id)} />
          {:else}
            <div class="empty rise-in">Nothing here. Try another source or “Show: All”.</div>
          {/each}
        {/key}
        {#if shown.length < list.length}
          {#key shown.length}<div class="sentinel" {@attach loadMore}></div>{/key}
        {/if}
      </div>
    </main>
  </div>
</section>

<style>
  .view { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .band {
    flex: none; display: grid; grid-template-columns: minmax(16rem, 21rem) 1fr; gap: 1.1rem; align-items: center;
    padding: .9rem 1.1rem; border-bottom: 1px solid var(--gap);
    background: var(--grain), radial-gradient(ellipse 60% 140% at 8% 30%, rgba(214, 135, 40, .55), rgba(120, 70, 20, .18) 55%, transparent 80%), linear-gradient(180deg, #24211d, #1a1b1d);
  }
  .total { display: flex; gap: .9rem; align-items: center; }
  .total img { width: 3.5rem; height: 3.5rem; border: 1px solid #000; box-shadow: 0 0 0 1px #6b5a35; }
  .big { font-size: 2.1rem; color: var(--orange); text-shadow: 0 2px 3px #000; line-height: 1; }
  .big small { font-size: 1.25rem; color: var(--text-2); }
  .total .meter { margin-top: .45rem; width: 13rem; }
  .small { font-size: .8rem; margin-top: .2rem; }
  .tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: .5rem; }
  .tile {
    display: grid; grid-template-columns: 2.75rem 1fr; gap: .65rem; align-items: center; text-align: left;
    background: rgba(10, 10, 11, .55); border: 1px solid #34363a; padding: .5rem .65rem; cursor: pointer; min-width: 0;
    transition: border-color .18s, background-color .18s, transform .18s, box-shadow .18s;
  }
  .tile:hover { border-color: var(--gold-line); background: rgba(30, 27, 20, .7); transform: translateY(-1px); box-shadow: 0 .3rem .8rem rgba(0, 0, 0, .45); }
  .tile:active { transform: none; }
  .tile img { width: 2.5rem; height: 2.5rem; transition: transform .18s; }
  .tile:hover img { transform: scale(1.06); }
  .t { color: var(--text-2); font-size: .8rem; }
  .v { font-size: 1.2rem; }
  .rows { padding: .4rem .5rem .9rem; }
  .subs { overflow: hidden; }
  .sentinel { height: 1px; }
  .group {
    display: flex; align-items: baseline; gap: .6rem; margin: .7rem 0 .25rem; padding: .3rem .65rem;
    color: var(--cream); background: linear-gradient(90deg, #2a2c2f, transparent); box-shadow: inset 2px 0 0 var(--gold-line);
  }
  .group:first-child { margin-top: .1rem; }
  .group .n { color: var(--muted); font-size: .8rem; }

  @media (max-width: 760px) {
    .band { grid-template-columns: 1fr; gap: .6rem; padding: .6rem .7rem; }
    .tiles { grid-template-columns: 1fr; }
  }
</style>
