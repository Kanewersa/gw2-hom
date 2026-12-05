<script lang="ts">
  import { app } from "../lib/state.svelte.ts";

  let button: HTMLButtonElement;
  let menu: HTMLDivElement;

  const time = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  /** Pin the menu under the button; the popover itself lives in the top layer. */
  function place(e: ToggleEvent) {
    if (e.newState !== "open") return;
    const r = button.getBoundingClientRect();
    menu.style.top = `${r.bottom + 6}px`;
    menu.style.right = `${innerWidth - r.right}px`;
  }
  function act(fn: () => void) {
    menu.hidePopover();
    fn();
  }
</script>

{#if app.account}
  <button type="button" class="who" bind:this={button} popovertarget="account-menu">
    <span class="nm">{app.account.name}</span>
    <span class="when" class:bad={!!app.accountError}>
      {app.accountBusy ? "updating…" : app.accountError ? "update failed" : `updated ${time(app.account.loadedAt)}`}
    </span>
    <span class="caret"></span>
  </button>

  <div id="account-menu" class="menu" popover bind:this={menu} onbeforetoggle={place}>
    {#if app.accountError}<p class="bad">{app.accountError}</p>{/if}
    <button type="button" disabled={app.accountBusy} onclick={() => act(() => app.refresh())}>Refresh now</button>
    <button type="button" onclick={() => act(() => app.go("settings"))}>API key and permissions</button>
    <button type="button" onclick={() => act(() => app.openSignIn())}>Use another key</button>
    <hr />
    <button type="button" onclick={() => act(() => app.signOut())}>Sign out</button>
  </div>
{/if}

<style>
  .who {
    display: grid; grid-template-columns: auto auto; column-gap: .55rem; align-items: center; text-align: right;
    background: rgba(0, 0, 0, .25); border: 1px solid #2e3033; padding: .2rem .6rem .2rem .75rem; cursor: pointer;
    transition: border-color .15s, background-color .15s;
  }
  .who:hover, .who:has(+ :popover-open) { border-color: #6c5a2e; background: rgba(40, 34, 22, .6); }
  .nm { color: var(--text); font-size: .95rem; }
  .when { grid-row: 2; font-size: .75rem; color: var(--muted); }
  .caret {
    grid-row: 1 / 3; grid-column: 2; width: 0; height: 0;
    border-top: .3rem solid #ddd; border-left: .26rem solid transparent; border-right: .26rem solid transparent;
    transition: transform .2s;
  }
  .who:has(+ :popover-open) .caret { transform: rotate(180deg); }

  .menu {
    position: fixed; inset: auto; margin: 0; min-width: 14rem; padding: .3rem 0; color: var(--text);
    background: var(--grain), #17181a; border: 1px solid #000; box-shadow: 0 0 0 1px #3a3b3d, 0 .6rem 1.6rem rgba(0, 0, 0, .7);
    opacity: 0; transform: translateY(-.35rem);
    transition: opacity .16s, transform .16s, overlay .16s allow-discrete, display .16s allow-discrete;
  }
  .menu:popover-open { opacity: 1; transform: none; }
  @starting-style { .menu:popover-open { opacity: 0; transform: translateY(-.35rem); } }
  .menu button {
    display: block; width: 100%; text-align: left; background: none; border: 0; padding: .4rem .9rem; cursor: pointer; font-size: .9rem;
    color: var(--cream); transition: background-color .12s;
  }
  .menu button:hover:not(:disabled) { background: rgba(255, 255, 255, .07); }
  .menu button:disabled { color: var(--muted); cursor: default; }
  .menu p { margin: .2rem .9rem .4rem; font-size: .8rem; max-width: 18rem; }
  hr { border: 0; border-top: 1px solid #2c2d30; margin: .3rem 0; }
</style>
