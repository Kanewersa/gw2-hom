<script lang="ts">
  import { onMount } from "svelte";
  import { app, REFRESH_MS, type View } from "./lib/state.svelte.ts";
  import { rise } from "./lib/motion.ts";
  import AccountMenu from "./components/AccountMenu.svelte";
  import Crest from "./components/Crest.svelte";
  import Ragged from "./components/Ragged.svelte";
  import SignIn from "./components/SignIn.svelte";
  import Objectives from "./views/Objectives.svelte";
  import Minis from "./views/Minis.svelte";
  import Settings from "./views/Settings.svelte";

  const TITLES: Record<View, string> = { objectives: "Objectives", minis: "Miniatures", settings: "Settings" };

  $effect(() => {
    document.documentElement.style.setProperty("--ui", String(app.scale));
  });

  // The highlight behind the active tab slides to the clicked one.
  const tabs: Partial<Record<View, HTMLButtonElement>> = {};
  let stripHeight = $state(0);
  let sel = $state({ top: 0, height: 0 });
  let selReady = $state(false);
  $effect(() => {
    void stripHeight;
    void app.scale;
    const b = tabs[app.view];
    if (!b) return;
    sel = { top: b.offsetTop, height: b.offsetHeight };
    // No slide on the first placement.
    if (!selReady) requestAnimationFrame(() => (selReady = true));
  });

  onMount(() => {
    void app.start();
    const stale = () => !app.account || Date.now() - app.account.loadedAt.getTime() > REFRESH_MS;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void app.refresh();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && stale()) void app.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  });
</script>

<div class="frame">
  <Ragged class="rag-outer" fill="#4a4d51" opacity={0.55} amp={9} seed={3} />
  <Ragged class="rag-inner" fill="#0e0f10" amp={7} seed={11} />

  <nav class="strip" aria-label="Sections" bind:clientHeight={stripHeight}>
    <span class="sel" class:ready={selReady} style="transform: translateY({sel.top}px); height: {sel.height}px"></span>
    <button type="button" bind:this={tabs.objectives} class:on={app.view === "objectives"} onclick={() => app.go("objectives")} title="Objectives" aria-current={app.view === "objectives" ? "page" : undefined}>
      <svg viewBox="0 0 32 32"><path d="M16 2l11 4.5-1 13C25 25 21 28.5 16 30.5 11 28.5 7 25 6 19.5L5 6.5z" /><path d="M16 8l2.2 5.6 6 .3-4.7 3.8 1.6 5.8L16 20.2l-5.1 3.3 1.6-5.8-4.7-3.8 6-.3z" fill="#060606" /></svg>
    </button>
    <button type="button" bind:this={tabs.minis} class:on={app.view === "minis"} onclick={() => app.go("minis")} title="Miniatures" aria-current={app.view === "minis" ? "page" : undefined}>
      <svg viewBox="0 0 32 32"><ellipse cx="16" cy="21" rx="7" ry="6" /><ellipse cx="7.5" cy="13" rx="3" ry="3.8" /><ellipse cx="24.5" cy="13" rx="3" ry="3.8" /><ellipse cx="12" cy="7.5" rx="2.8" ry="3.6" /><ellipse cx="20" cy="7.5" rx="2.8" ry="3.6" /></svg>
    </button>
    <button type="button" bind:this={tabs.settings} class="bottom" class:on={app.view === "settings"} onclick={() => app.go("settings")} title="Settings" aria-current={app.view === "settings" ? "page" : undefined}>
      <svg viewBox="0 0 32 32"><path d="M14 2h4l.7 3.6 2.6 1.1 3-2.1 2.9 2.9-2.1 3 1.1 2.6L30 14v4l-3.6.7-1.1 2.6 2.1 3-2.9 2.9-3-2.1-2.6 1.1L18 30h-4l-.7-3.6-2.6-1.1-3 2.1-2.9-2.9 2.1-3-1.1-2.6L2 18v-4l3.6-.7 1.1-2.6-2.1-3 2.9-2.9 3 2.1 2.6-1.1zM16 11a5 5 0 100 10 5 5 0 000-10z" /></svg>
    </button>
  </nav>

  <div class="win">
    <header class="head">
      <Crest />
      <h1>Hall of Monuments</h1>
      {#key app.view}<span class="sub" in:rise={{ x: 8, y: 0, duration: 220 }}>{TITLES[app.view]}</span>{/key}
      <span class="grow"></span>
      {#if app.account}
        <AccountMenu />
      {:else if app.key && app.accountBusy}
        <span class="dim">Loading your account…</span>
      {:else}
        <button type="button" class="btn" onclick={() => app.openSignIn()}>Sign in</button>
      {/if}
      <div class="loadbar" class:on={app.accountBusy || !!app.dataProgress} aria-hidden="true"><i></i></div>
    </header>

    <div class="pages">
      {#key app.view}
        <div class="page" in:rise={{ y: 12 * app.navDir, duration: 280 }}>
          {#if app.view === "objectives"}
            <Objectives />
          {:else if app.view === "minis"}
            <Minis />
          {:else}
            <Settings />
          {/if}
        </div>
      {/key}
    </div>
  </div>
</div>

<SignIn />

<style>
  .frame {
    position: fixed; inset: .9rem; margin: 0 auto; max-width: calc((100vh - 1.8rem) * 16 / 9);
    display: grid; grid-template-columns: 3.4rem 1fr;
    animation: frame-in .45s cubic-bezier(.2, .7, .2, 1) backwards;
  }
  @keyframes frame-in { from { opacity: 0; transform: scale(.985); } }
  .frame :global(.rag-outer) { inset: calc(-.75rem - 9px) calc(-.75rem - 9px) calc(-.85rem - 9px) calc(-.6rem - 9px); }
  .frame :global(.rag-inner) { inset: calc(-.4rem - 7px); }

  .strip { background: #060606; padding-top: 4.4rem; display: flex; flex-direction: column; gap: .25rem; position: relative; z-index: 2; }
  .strip button {
    position: relative; width: 3.4rem; height: 3.1rem; border: 0; background: none; cursor: pointer; display: grid; place-items: center;
    opacity: .62; transition: opacity .2s;
  }
  .strip button:hover, .strip button.on { opacity: 1; }
  .sel {
    position: absolute; top: 0; left: -.5rem; width: 3.9rem;
    background: linear-gradient(90deg, #3d4044, #2a2c2f);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08), 0 0 0 1px #000;
  }
  .sel::after { content: ""; position: absolute; right: 0; top: 18%; bottom: 18%; width: 2px; background: var(--gold-line); box-shadow: 0 0 .5rem rgba(214, 176, 74, .7); }
  .sel.ready { transition: transform .32s cubic-bezier(.2, .8, .2, 1), height .32s; }
  .strip svg { width: 1.75rem; height: 1.75rem; fill: #e9e6df; transition: transform .2s; }
  .strip button:hover svg { transform: scale(1.06); }
  .strip .bottom { margin-top: auto; margin-bottom: .6rem; }

  .win { background: var(--grain), var(--win); display: flex; flex-direction: column; min-width: 0; min-height: 0; position: relative; }
  .head {
    display: flex; align-items: center; gap: .9rem; height: 3.4rem; padding: 0 .9rem 0 3.4rem; flex: none;
    background: var(--grain), linear-gradient(180deg, #17181a, #101112); border-bottom: 1px solid var(--gap); position: relative; z-index: 3;
  }
  .head :global(.crest) {
    position: absolute; left: -2.7rem; top: -.6rem; width: 4.9rem; height: 4.9rem; z-index: 3;
    filter: drop-shadow(0 .25rem .4rem rgba(0, 0, 0, .85)); pointer-events: none;
  }
  h1 { margin: 0; font-weight: 400; font-size: 1.85rem; color: var(--cream); text-shadow: 0 1px 3px #000; white-space: nowrap; }
  .sub { color: var(--text); display: inline-block; }
  .grow { flex: 1; }

  .loadbar { position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; overflow: hidden; opacity: 0; transition: opacity .4s; }
  .loadbar.on { opacity: 1; }
  .loadbar i {
    position: absolute; top: 0; bottom: 0; width: 30%;
    background: linear-gradient(90deg, transparent, var(--bar-b), #fff1c4, var(--bar-b), transparent);
    animation: sweep 1.4s cubic-bezier(.4, 0, .6, 1) infinite;
  }
  @keyframes sweep { from { transform: translateX(-100%); } to { transform: translateX(340%); } }

  .pages { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
  .page { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .page > :global(*) { flex: 1; min-height: 0; }

  @media (max-width: 760px) {
    .frame { inset: 0; max-width: none; grid-template-columns: 2.9rem 1fr; }
    .frame :global(.ragged) { display: none; }
    .strip { padding-top: .5rem; }
    .strip button { width: 2.9rem; }
    .sel { left: 0; width: 2.9rem; }
    .head { padding-left: .75rem; gap: .6rem; }
    .head :global(.crest), .sub { display: none; }
    h1 { font-size: 1.35rem; }
  }
</style>
