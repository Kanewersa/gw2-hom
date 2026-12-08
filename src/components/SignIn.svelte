<script lang="ts">
  import { app } from "../lib/state.svelte.ts";
  import { PERMISSIONS } from "../lib/account.ts";
  import Ragged from "./Ragged.svelte";

  let dialog: HTMLDialogElement;
  let key = $state("");
  let reveal = $state(false);
  let remember = $state(app.remember);

  $effect(() => {
    if (app.signInOpen && !dialog.open) {
      key = "";
      reveal = false;
      dialog.showModal();
    } else if (!app.signInOpen && dialog.open) {
      dialog.close();
    }
  });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    void app.signIn(key, remember);
  }
</script>

<dialog bind:this={dialog} class="dlg" aria-labelledby="signin-title" onclose={() => (app.signInOpen = false)}
  onclick={(e) => { if (e.target === dialog) app.signInOpen = false; }}>
  <div class="box">
    <Ragged class="rag" fill="#0e0f10" amp={6} seed={5} />
    <div class="body">
      <header>
        <h2 id="signin-title">Sign in</h2>
        <button type="button" class="x" aria-label="Close" onclick={() => (app.signInOpen = false)}>✕</button>
      </header>

      <p>
        Guild Wars 2 has no login for other websites, so you sign in with an <b>API key</b>: a read-only pass that lets this
        page see your account. It stays in this browser and only goes to the official GW2 API.
      </p>

      <ol>
        <li>Open <a href="https://account.arena.net/applications" target="_blank" rel="noopener">account.arena.net/applications</a> and click <b>New Key</b>.</li>
        <li>
          Name it anything and tick these permissions:
          <span class="perms">
            {#each PERMISSIONS as p (p.name)}<span class="perm" title={p.use}>{p.name}</span>{/each}
          </span>
        </li>
        <li>Copy the key and paste it below.</li>
      </ol>

      <form onsubmit={submit}>
        <div class="keyrow">
          <!-- svelte-ignore a11y_autofocus -->
          <input class="field" type={reveal ? "text" : "password"} bind:value={key} placeholder="Paste your API key"
            autocomplete="off" spellcheck="false" aria-label="API key" autofocus />
          <button type="button" class="btn ghost" onclick={() => (reveal = !reveal)}>{reveal ? "Hide" : "Show"}</button>
        </div>
        {#if app.signInError}<p class="bad err">{app.signInError}</p>{/if}
        <label class="keep"><input type="checkbox" bind:checked={remember} /> Keep me signed in on this device</label>
        <div class="acts">
          <button type="button" class="btn ghost" onclick={() => (app.signInOpen = false)}>Cancel</button>
          <button type="submit" class="btn" disabled={app.accountBusy || !key.trim()}>{app.accountBusy ? "Checking the key…" : "Sign in"}</button>
        </div>
      </form>
    </div>
  </div>
</dialog>

<style>
  .dlg {
    padding: 0; border: 0; background: none; color: var(--text); overflow: visible; width: min(36rem, calc(100vw - 2rem)); max-width: none;
    opacity: 0; transform: translateY(.8rem) scale(.97);
    transition: opacity .22s, transform .22s cubic-bezier(.2, .8, .2, 1), overlay .22s allow-discrete, display .22s allow-discrete;
  }
  .dlg[open] { opacity: 1; transform: none; }
  @starting-style { .dlg[open] { opacity: 0; transform: translateY(.8rem) scale(.97); } }
  .dlg::backdrop { background: rgba(0, 0, 0, 0); transition: background-color .22s, overlay .22s allow-discrete, display .22s allow-discrete; }
  .dlg[open]::backdrop { background: rgba(0, 0, 0, .62); }
  @starting-style { .dlg[open]::backdrop { background: rgba(0, 0, 0, 0); } }

  .box { position: relative; isolation: isolate; }
  .box :global(.rag) { inset: calc(-.35rem - 6px); }
  .body { position: relative; background: var(--grain), var(--win); border: 1px solid #000; padding: 0 1.3rem 1.2rem; }
  header {
    display: flex; align-items: center; margin: 0 -1.3rem .8rem; padding: .55rem .8rem .55rem 1.3rem;
    background: var(--grain), linear-gradient(180deg, #17181a, #101112); border-bottom: 1px solid var(--gap);
  }
  h2 { flex: 1; margin: 0; font-weight: 400; font-size: 1.45rem; color: var(--cream); text-shadow: 0 1px 3px #000; }
  .x {
    width: 1.7rem; height: 1.7rem; border-radius: 50%; border: 1px solid #5b5d60; background: #1c1d1f; color: #ddd; cursor: pointer;
    font-size: .8rem; line-height: 1; transition: background-color .15s, border-color .15s;
  }
  .x:hover { background: #7a2a22; border-color: #c0574a; }
  p { color: var(--text-2); margin: 0 0 .8rem; font-size: .92rem; }
  b { font-weight: 400; color: var(--cream); }
  ol { margin: 0 0 1rem; padding-left: 1.3rem; color: var(--text-2); font-size: .92rem; display: grid; gap: .45rem; }
  .perms { display: flex; flex-wrap: wrap; gap: .3rem; margin-top: .35rem; }
  .perm { background: #101112; border: 1px solid #3a3b3d; padding: .05rem .45rem; font-size: .82rem; color: var(--cream); cursor: help; }
  .keyrow { display: flex; gap: .5rem; }
  .keyrow input { flex: 1; min-width: 0; font-size: 1rem; padding: .4rem .6rem; }
  .err { margin: .5rem 0 0; }
  .keep { display: flex; align-items: center; gap: .45rem; margin-top: .7rem; color: var(--text-2); font-size: .9rem; cursor: pointer; }
  .keep input { accent-color: #c9a24f; width: 1rem; height: 1rem; }
  .acts { display: flex; justify-content: flex-end; gap: .5rem; margin-top: 1rem; }
  .acts .btn { font-size: 1rem; padding: .3rem 1.2rem; }
</style>
