<script lang="ts">
  import { keys } from "../commands.ts";
</script>

<details>
  <summary>How Digga uses your Discogs account</summary>
  <ul>
    <li>
      Digga checks your username and fetches your lists when you connect or open Settings. This
      usually takes two requests.
    </li>
    <li>
      Importing your collection, wantlist or a seller’s shop takes one request per 100 items. Use
      “Check the list again” on the Maybe shelf in Twelves to import your list.
    </li>
    <li>
      Want and Grail add records to your Discogs wantlist. Undoing or changing a verdict can remove
      them. Adding other pressings in Twelves also updates your wantlist.
    </li>
    <li>Press <kbd>{keys.price.key}</kbd> to look up the price of the current release.</li>
  </ul>
  <p>
    Digga waits at least 1.1 seconds between requests to stay under the limit of 60 per minute. If
    you’re close to the limit, requests pause. If a wantlist update fails, Digga may try again
    automatically.
  </p>
  <p>
    Digga saves your token on this computer and sends it only to api.discogs.com. Discogs doesn’t
    let you limit what a token can do. You can revoke it on discogs.com at any time.
  </p>
  <p>
    Digga leaves your collection and custom lists unchanged. It doesn’t read orders or messages.
  </p>
</details>

<style>
  details {
    color: var(--fg-muted);
    font-size: var(--text-sm);
  }
  summary {
    color: var(--fg);
    text-decoration: underline;
    text-decoration-style: dotted;
    text-underline-offset: 3px;
  }
  ul {
    margin: 10px 0;
    padding-left: 1.2em;
  }
  li + li {
    margin-top: 4px;
  }
  kbd {
    font-family: var(--mono);
    font-weight: 600;
    color: var(--fg-accent);
  }
</style>
