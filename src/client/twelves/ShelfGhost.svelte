<script lang="ts">
  import Ghost from "../components/Ghost.svelte";

  /** The rows of the first shelf Twelves reads, in the box's columns. */
  const RECORDS = [
    ["9em", "13em"],
    ["6em", "9em"],
    ["12em", "8em"],
    ["8em", "11em"],
    ["10em", "6em"],
    ["7em", "12em"],
    ["11em", "9em"],
    ["6em", "10em"],
  ] as const;
</script>

<p class="visually-hidden">Loading…</p>
<div class="box ghosts" aria-hidden="true">
  {#each RECORDS as [artist, title], index (index)}
    <div class="row">
      <Ghost width="4.5em" />
      <span class="lines"><Ghost width={artist} /><Ghost width={title} /></span>
      <span class="lines where">
        <Ghost width="11em" size="var(--text-sm)" /><Ghost width="5em" size="var(--text-sm)" />
      </span>
      <span class="stamp"></span>
      <span class="day"><Ghost width="3.2em" size="var(--text-sm)" /></span>
    </div>
  {/each}
</div>

<style>
  /* Starts where the first record will, under the table's headers. */
  .box {
    margin-top: 40px;
    border-top: 1px solid var(--rule);
    mask-image: linear-gradient(black 30%, transparent);
  }
  /* The columns and the height of a record in Twelves.svelte's table. */
  .row {
    display: grid;
    grid-template-columns:
      calc(9.5 * var(--text-md) + 20px)
      minmax(0, 1fr)
      calc(23.5 * var(--text-md) + 40px)
      calc(7.5 * var(--text-md) + 20px)
      calc(5 * var(--text-md));
    align-items: center;
    min-height: 62px;
    padding: 10px 16px;
    border-bottom: 1px solid var(--rule-soft);
  }
  .lines {
    display: grid;
  }
  .day {
    justify-self: end;
  }
  .stamp {
    width: 5.2em;
    height: 1.5em;
    border-radius: 4px;
    background: var(--ghost);
  }
  @media (max-width: 1100px) {
    .row {
      grid-template-columns:
        calc(8 * var(--text-md) + 20px) minmax(0, 1fr) calc(7.5 * var(--text-md) + 20px)
        calc(5 * var(--text-md));
    }
    .where {
      display: none;
    }
  }
</style>
