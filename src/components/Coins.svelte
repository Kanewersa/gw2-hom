<script lang="ts">
  import { ICON, ic } from "../lib/gw2/icons.ts";

  let { copper }: { copper: number } = $props();
  const g = $derived(Math.floor(copper / 10000));
  const s = $derived(Math.floor(copper / 100) % 100);
  const c = $derived(copper % 100);
</script>

<span class="amt" title="{g.toLocaleString('en')} g {s} s {c} c">
  {#if g}{g.toLocaleString("en")}<img class="coin" src={ic(ICON.coinGold)} alt="gold" />{/if}
  {#if g < 100 && (s || (g && c))}{s}<img class="coin" src={ic(ICON.coinSilver)} alt="silver" />{/if}
  {#if g < 10 && (c || (!g && !s))}{c}<img class="coin" src={ic(ICON.coinCopper)} alt="copper" />{/if}
</span>
