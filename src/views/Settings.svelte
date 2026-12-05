<script lang="ts">
  import { app, UI_SIZES, type UiSize } from "../lib/state.svelte.ts";
  import { PERMISSIONS } from "../lib/account.ts";

  const built = $derived(new Date(app.data.generated));
  const date = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
</script>

<section class="view scroll">
  <div class="cols">
    <div class="panel rise-in" style="--i: 0">
      <h2>Account</h2>
      {#if app.account}
        <p>
          Signed in as <b>{app.account.name}</b>{app.remember ? "" : " until you close the browser"}.
          The key and a copy of your account data stay in this browser and are only sent to the official GW2 API.
        </p>
        <table class="perms">
          <tbody>
            {#each PERMISSIONS as p (p.name)}
              {@const has = app.account.permissions.includes(p.name)}
              <tr>
                <td class="mark"><span class:ok={has} class:bad={!has}>{has ? "✓" : "✗"}</span></td>
                <td>{p.name}</td>
                <td class="dim">{p.use}{p.required ? " (required)" : ""}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        {#if PERMISSIONS.some((p) => !app.account?.permissions.includes(p.name))}
          <p class="dim">Missing a permission? Make a new key with it ticked and sign in with that one.</p>
        {/if}
        <div class="acts">
          <button type="button" class="btn" onclick={() => app.openSignIn()}>Use another key</button>
          <button type="button" class="btn" onclick={() => app.signOut()}>Sign out</button>
        </div>
      {:else}
        <p>
          Sign in with a GW2 API key to see your progress, the minis you're missing and what your wallet can buy.
          Without it you can still browse every miniature.
        </p>
        <button type="button" class="btn" onclick={() => app.openSignIn()}>Sign in</button>
      {/if}
    </div>

    <div class="panel rise-in" style="--i: 1">
      <h2>Interface size</h2>
      <p>Text and layout already grow with the window. This makes everything bigger or smaller on top of that.</p>
      <select value={app.uiSize} onchange={(e) => app.setUiSize(e.currentTarget.value as UiSize)}>
        {#each UI_SIZES as s (s.key)}<option value={s.key}>{s.label}</option>{/each}
      </select>

      <h2 class="gap">Game data</h2>
      <p>
        {app.data.minis.length} miniatures and their sources, built {date(built)} from the GW2 API and the Guild Wars 2 Wiki.
        Trading Post prices {app.pricesAt ? `updated ${time(app.pricesAt)}` : "from the same day"}.
      </p>
      <p class="dim">The page updates this on its own once a week. Update it by hand after a game patch.</p>
      <button type="button" class="btn" disabled={!!app.dataProgress} onclick={() => app.updateData()}>
        {app.dataProgress ? `Updating: ${app.dataProgress}…` : "Update game data"}
      </button>
      {#if app.dataError}<p class="bad">{app.dataError}</p>{/if}

      <p class="dim credits">
        Item, achievement and price data from the official GW2 API. Vendor and acquisition data from the
        <a class="link" href="https://wiki.guildwars2.com/" target="_blank" rel="noopener">Guild Wars 2 Wiki</a>.
        Guild Wars 2 assets © ArenaNet. This is a fan site, not affiliated with ArenaNet.
      </p>
    </div>
  </div>
</section>

<style>
  .view { flex: 1; min-height: 0; }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 2rem; padding: 1.5rem 1.75rem; max-width: 80rem; }
  h2 { font-weight: 400; font-size: 1.25rem; margin: 0 0 .4rem; color: var(--cream); }
  h2.gap { margin-top: 1.75rem; }
  p { color: var(--text-2); margin: .4rem 0 .9rem; }
  b { font-weight: 400; color: var(--cream); }
  .perms { border-collapse: collapse; margin: .2rem 0 .6rem; font-size: .9rem; }
  .perms td { padding: .2rem .6rem .2rem 0; }
  .mark { width: 1.2rem; }
  .acts { display: flex; gap: .5rem; margin-top: .9rem; }
  .credits { margin-top: 2rem; font-size: .8rem; }
  @media (max-width: 760px) {
    .cols { grid-template-columns: 1fr; padding: 1rem; gap: 1rem; }
  }
</style>
