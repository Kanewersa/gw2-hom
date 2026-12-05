<script lang="ts">
  import type { Offer } from "../lib/data/types.ts";
  import { ICON, RARITY_COLOR, chatLink, ic, wikiUrl } from "../lib/gw2/icons.ts";
  import { achievementFor, currencyIcon, formatStay, liveOffers, offerGold, pastGemPrice, sourceIcon, type MiniView, type SourceFilter, type Wallet } from "../lib/minis.ts";
  import { app } from "../lib/state.svelte.ts";
  import { copyText } from "../lib/browser.ts";
  import { reveal } from "../lib/motion.ts";
  import Coins from "./Coins.svelte";
  import Cost from "./Cost.svelte";

  let { view, index = 0, wallet, source, currency, open, ontoggle }: {
    view: MiniView; index?: number; wallet: Wallet; source: SourceFilter;
    /** Offers in this currency are shown first (the picked vendor currency, or the one the list is sorted by). */
    currency: string | null;
    open: boolean; ontoggle: () => void;
  } = $props();

  const m = $derived(view.mini);
  const pref = $derived(source === "all" || source === "bank" ? null : source);
  /** Lists whose price column can show an offer's cost. Not the forge: a recipe's ingredients don't fit there. */
  const offerKind = (k: string | null) => (k === "vendor" || k === "fest" || k === "pvp" || k === "blc" || k === "gem" ? k : undefined);
  /** "Digital Deluxe Upgrade (Gem Store)" for a bundle, else the vendor. */
  const offerLabel = (o: Offer) => (o.via ? `${o.via} (${o.vendor})` : o.vendor);
  const inStore = $derived(liveOffers(m, "gem").length > 0);
  /** Usual price of a Gem Store mini that is out of the store, shown where the price would be. */
  const pastGem = $derived(m.sources.includes("gem") && !inStore ? pastGemPrice(m) : null);

  function best(kind?: Offer["kind"]): Offer | undefined {
    const inCurrency = liveOffers(m, kind, currency);
    const offers = inCurrency.length ? inCurrency : liveOffers(m, kind);
    return offers.find((o) => wallet.affords(o)) ?? offers[0];
  }

  /** In the Achievements and Collections lists the price column shows progress instead. */
  const achProgress = $derived.by(() => {
    if (pref !== "ach" && pref !== "coll") return undefined;
    const a = achievementFor(m, pref === "coll");
    return a ? { a, p: app.account?.achievements?.get(a.id) } : undefined;
  });

  /** The offer whose cost fills the price column, if a price from the TP doesn't. */
  const priceOffer = $derived.by(() => {
    if (view.owned || view.stash || achProgress) return undefined;
    const k = offerKind(pref);
    if (view.gold !== null && (!pref || pref === "tp" || pref === "forge" || !k || !best(k))) return undefined;
    return k ? best(k) : best();
  });

  /** Short "where from" parts under the name. */
  const how = $derived.by(() => {
    const parts: { icon?: string; text: string; offer?: Offer; muted?: string }[] = [];
    if (view.stash) parts.push({ icon: ICON.bank, text: `In ${view.stash.join(", ")}` });
    if (m.sources.includes("tp") && (!pref || pref === "tp")) parts.push({ icon: ICON.tp, text: "Trading Post" });
    const kinds = pref ? [offerKind(pref)].filter(Boolean) as Offer["kind"][] : (["vendor", "fest", "pvp", "blc", "gem"] as const);
    for (const k of kinds) {
      const o = best(k);
      if (o) {
        parts.push({ text: offerLabel(o), offer: o === priceOffer ? undefined : o, muted: [o.place, o.requires && `needs ${o.requires}`].filter(Boolean).join(" · ") });
        if (!pref) break;
      }
    }
    if (pref === "forge") {
      const recipes = liveOffers(m, "forge");
      if (recipes.length) parts.push({ icon: ICON.forge, text: "Mystic Forge", offer: recipes[0], muted: recipes.length > 1 ? `or ${recipes.length - 1} more` : undefined });
    }
    for (const a of m.achievements) parts.push({ icon: a.collection ? ICON.collections : ICON.hero, text: a.name });
    for (const n of m.notes) if (!pref || n.kind === pref) parts.push({ icon: sourceIcon(n.kind), text: n.text });
    if (m.sources.includes("gem") && !inStore && (pref === "gem" || !parts.length)) {
      const bundle = m.offers.find((o) => o.kind === "gem" && o.via)?.via;
      parts.push({
        icon: ICON.gem, text: "Not in the Gem Store now",
        muted: m.gemLast ? `last there ${formatStay(m.gemLast)}` : bundle ? `was sold in ${bundle}` : undefined,
      });
    }
    if (m.sources.includes("forge") && !parts.length) parts.push({ icon: ICON.forge, text: "Mystic Forge" });
    if (!parts.length) parts.push({ text: m.unlock || "No details yet, see the wiki" });
    return parts.slice(0, 3);
  });

  const affords = $derived(priceOffer ? wallet.affords(priceOffer) : null);
  let copied = $state(false);

  async function copy() {
    if (m.itemId && (await copyText(chatLink(m.itemId)))) {
      copied = true;
      setTimeout(() => (copied = false), 1500);
    }
  }
  function onkey(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ontoggle(); }
  }
</script>

<!-- Only the first screenful fades in; rows added while scrolling appear at once. -->
<div class="row" class:rise-in={index < 20} class:owned={view.owned} class:open style="--i: {Math.min(index, 14)}">
  <div class="head" role="button" tabindex="0" onclick={ontoggle} onkeydown={onkey} aria-expanded={open}>
    <img class="ic" src={ic(m.icon)} alt="" loading="lazy" />
    <div class="info">
      <div class="nm" style="color: {RARITY_COLOR[m.rarity]}">{m.name}</div>
      <div class="how">
        {#each how as p, i (i)}
          <span>
            {#if p.icon}<img src={ic(p.icon)} alt="" />{/if}{p.text}{#if p.offer}:&nbsp;<Cost cost={p.offer.cost} />{/if}
            {#if p.muted}<span class="dim">({p.muted})</span>{/if}
          </span>
        {/each}
      </div>
    </div>
    <div class="price">
      {#if view.owned}
        <span class="ok">Unlocked ✓</span>
      {:else if view.stash}
        <span class="ok">Free</span><span class="sub">use it from your bags</span>
      {:else if achProgress}
        {@const p = achProgress.p}
        {#if p?.done}
          <span class="ok">Done</span><span class="sub">reward not used yet?</span>
        {:else if p}
          {p.current ?? 0} / {p.max ?? "?"}
          <span class="pbar"><i style="width: {p.max ? (100 * (p.current ?? 0)) / p.max : 0}%"></i></span>
        {:else}
          <span class="sub">{app.account?.achievements ? "not started" : achProgress.a.collection ? "collection" : "achievement"}</span>
        {/if}
      {:else if priceOffer}
        <Cost cost={priceOffer.cost} />
        <span class="sub" class:ok={affords === true}>
          {priceOffer.requires ? "has a requirement" : priceOffer.kind === "gem" ? "Gem Store" : affords === true ? "You can afford it" : affords === false ? "Not enough" : ""}
        </span>
      {:else if view.gold !== null}
        <Coins copper={view.gold} />
        <span class="sub">{!view.goldVia ? "Trading Post" : view.goldVia.kind === "forge" ? "Mystic Forge" : view.goldVia.via ? "in a bundle" : "via vendor"}</span>
      {:else if pastGem !== null}
        <span class="was"><Cost cost={[[pastGem, "Gem"]]} /></span>
        <span class="sub">not in the store now</span>
      {:else}
        <!-- A story chapter or a reward track has no price to show; its note says what to do. -->
        <span class="sub">{pref === "forge" && liveOffers(m, "forge").length ? "not all on the TP" : m.notes.length ? "" : "no price"}</span>
      {/if}
    </div>
  </div>

  {#if open}
    <div class="detail" transition:reveal>
      <div>
        <div class="dh">How to get it:</div>
        <ul>
          {#if view.stash}<li><img src={ic(ICON.bank)} alt="" />Already yours, sitting in {view.stash.join(", ")}. Double-click it in game.</li>{/if}
          {#if m.itemId && app.prices[m.itemId] && m.tradeable}
            <li><img src={ic(ICON.tp)} alt="" />Trading Post: <Coins copper={app.prices[m.itemId]} /> <span class="dim">(lowest listing)</span></li>
          {/if}
          {#each m.offers as o, i (i)}
            {#if o.kind === "forge"}
              {@const gold = offerGold(o, app.prices, app.data.currencies)}
              <li class="recipe">
                <img src={ic(ICON.forge)} alt="" />Mystic Forge:
                {#each o.cost as [amount, cur], j (j)}
                  {@const icon = currencyIcon(cur, app.data.currencies)}
                  <span class="ing">{amount.toLocaleString("en")}{#if icon}<img src={ic(icon)} alt="" />{/if}{cur}</span>
                {/each}
                {#if gold !== null}<span class="have">≈ <Coins copper={gold} /> on the TP</span>{/if}
              </li>
            {:else}
              <li class:hist={o.historical}>
                <img src={ic(sourceIcon(o.kind))} alt="" />
                {o.vendor}{#if o.via}:&nbsp;{o.via}{/if}{#if o.place}<span class="dim">&nbsp;({o.place})</span>{/if}{o.historical ? (o.kind === "gem" ? " (not in the store now)" : " (historical)") : ""}:&nbsp;<Cost cost={o.cost} />
                {#if o.requires}<span class="dim">needs {o.requires}</span>{/if}
                {#if !o.historical && !o.requires}
                  {#each o.cost as [amount, cur], j (j)}
                    {@const h = wallet.have(cur)}
                    {#if h !== null}<span class="have" class:ok={h >= amount}>have {cur === "Coin" ? Math.floor(h / 10000).toLocaleString("en") + " g" : h.toLocaleString("en")}</span>{/if}
                  {/each}
                {/if}
              </li>
            {/if}
          {/each}
          {#if m.gemLast && !inStore}
            <li class="hist"><img src={ic(ICON.gem)} alt="" />Last in the Gem Store: {formatStay(m.gemLast)}</li>
          {/if}
          {#each m.achievements as a (a.id)}
            {@const p = app.account?.achievements?.get(a.id)}
            <li>
              <img src={ic(a.collection ? ICON.collections : ICON.hero)} alt="" />{a.collection ? "Collection" : "Achievement"}:&nbsp;
              <a class="link" href={wikiUrl(a.name)} target="_blank" rel="noopener">{a.name}</a>
              {#if p}<span class="have" class:ok={p.done}>{p.done ? "done" : `${p.current ?? 0} / ${p.max ?? "?"}`}</span>{/if}
            </li>
          {/each}
          {#each m.notes as n, i (i)}
            <li class="note-item">
              <img src={ic(sourceIcon(n.kind))} alt="" />
              <span>{n.text}{#if n.page}&nbsp;<a class="link" href={wikiUrl(n.page)} target="_blank" rel="noopener">(wiki)</a>{/if}
                {#if n.more}<span class="more">{n.more}</span>{/if}</span>
            </li>
          {/each}
          {#if m.sources.includes("forge") && !m.offers.some((o) => o.kind === "forge")}<li><img src={ic(ICON.forge)} alt="" />Mystic Forge recipe, ingredients on the wiki</li>{/if}
          {#if !m.offers.length && !m.achievements.length && !m.notes.length && !m.tradeable && !m.sources.includes("forge")}<li>No structured data. See the wiki.</li>{/if}
        </ul>
        {#if m.unlock}<div class="note">In-game hint: {m.unlock}</div>{/if}
      </div>
      <div class="acts">
        <a class="btn" href={wikiUrl(m.wiki ?? m.name)} target="_blank" rel="noopener">Open wiki</a>
        {#if m.itemId}<button type="button" class="btn" onclick={copy}>{copied ? "Copied" : "Copy chat link"}</button>{/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .row {
    position: relative; margin-bottom: .2rem; background: linear-gradient(180deg, #25272b, #202225); border: 1px solid #111;
    transition: border-color .2s; content-visibility: auto; contain-intrinsic-size: auto 3.75rem;
  }
  /* Hover and open tints are overlays, so they can fade (gradients can't). */
  .row { isolation: isolate; }
  .row::before, .row::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; opacity: 0; transition: opacity .18s; }
  .row::before { background: rgba(255, 255, 255, .045); }
  .row::after { background: linear-gradient(180deg, rgba(120, 95, 40, .22), rgba(60, 48, 25, .1)); }
  .row:hover::before, .row.open::after { opacity: 1; }
  .row.open { border-color: #6c5a2e; }
  .row.owned .head { opacity: .55; }
  .head { display: grid; grid-template-columns: 2.9rem 1fr auto; gap: .75rem; align-items: center; padding: .38rem .65rem .38rem .38rem; cursor: pointer; }
  .ic { width: 2.9rem; height: 2.9rem; border: 1px solid #000; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .08); transition: box-shadow .2s; }
  .row:hover .ic, .row.open .ic { box-shadow: 0 0 0 1px #6c5a2e; }
  .info { min-width: 0; }
  .nm { font-size: 1rem; }
  .how { font-size: .8rem; color: var(--text-2); display: flex; flex-wrap: wrap; gap: .1rem .9rem; margin-top: .1rem; }
  .how > span { display: inline-flex; align-items: center; gap: .25rem; flex-wrap: wrap; }
  .how img { width: 1rem; height: 1rem; }
  .price { text-align: right; font-size: .95rem; white-space: nowrap; }
  .sub { display: block; font-size: .75rem; color: var(--muted); margin-top: .05rem; }
  .sub.ok { color: var(--green); }
  .pbar { display: block; width: 8rem; height: .3rem; background: var(--bar-empty); margin: .3rem 0 0 auto; }
  .pbar i { display: block; height: 100%; background: linear-gradient(90deg, var(--bar-a), var(--bar-b)); }
  .detail {
    border-top: 1px solid #3b352a; margin: 0 .65rem; padding: .5rem 0 .6rem 3.25rem;
    display: grid; grid-template-columns: 1fr auto; gap: .75rem;
  }
  .dh { color: var(--text-2); font-size: .8rem; margin-bottom: .25rem; }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: .25rem; font-size: .88rem; }
  li { display: flex; align-items: center; gap: .45rem; flex-wrap: wrap; }
  li > img { width: 1.1rem; height: 1.1rem; }
  li.hist { color: var(--muted); }
  li.recipe { gap: .3rem .55rem; }
  .ing { display: inline-flex; align-items: center; gap: .2rem; }
  .ing img { width: 1rem; height: 1rem; }
  li.note-item { align-items: flex-start; flex-wrap: nowrap; }
  .more { display: block; color: var(--muted); font-size: .8rem; margin-top: .1rem; }
  .was { opacity: .6; }
  .have { font-size: .75rem; color: var(--muted); }
  .note { color: var(--muted); font-size: .8rem; margin-top: .4rem; }
  .acts { display: flex; flex-direction: column; gap: .4rem; align-items: stretch; }
  .acts .btn { text-align: center; }
</style>
