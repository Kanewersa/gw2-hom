<script lang="ts">
  import type { Cost } from "../lib/data/types.ts";
  import { ic } from "../lib/gw2/icons.ts";
  import { currencyIcon } from "../lib/minis.ts";
  import { app } from "../lib/state.svelte.ts";
  import Coins from "./Coins.svelte";

  let { cost }: { cost: Cost[] } = $props();
  const parts = $derived(cost.filter(([a]) => a));
</script>

{#if !parts.length}Free{:else}
  {#each parts as [amount, cur], i (i)}
    {#if cur === "Coin"}<Coins copper={amount} />{:else}
      {@const icon = currencyIcon(cur, app.data.currencies)}
      <span class="amt" title={cur}>{amount.toLocaleString("en")}{#if icon}<img src={ic(icon)} alt={cur} />{:else}&nbsp;{cur}{/if}</span>
    {/if}
  {/each}
{/if}
