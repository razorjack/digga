<script lang="ts">
  import { onMount, tick } from "svelte";
  import { formatCount, formatEta } from "../shared/display.ts";
  import Ghost from "./components/Ghost.svelte";
  import HelpOverlay from "./components/HelpOverlay.svelte";
  import Icon from "./components/Icon.svelte";
  import Key from "./components/Key.svelte";
  import LoadIndicator from "./components/LoadIndicator.svelte";
  import { action, dispatch, eventShortcut, helpFor, keys, type CommandGroup } from "./commands.ts";
  import { isSelectAll, isTyping, NOT_A_VIDEO_LINK, pastedLink } from "./keymap.ts";
  import ViewChooser from "./components/ViewChooser.svelte";
  import { loadStatus } from "./load-status.svelte.ts";
  import Settings from "./pages/Settings.svelte";
  import Shop from "./pages/Shop.svelte";
  import Setup from "./pages/Setup.svelte";
  import Triage from "./pages/Triage.svelte";
  import Twelves from "./pages/Twelves.svelte";
  import { readAheadFor } from "./preload.ts";
  import { getRoute, localhostAlternative, navigate } from "./router.svelte.ts";
  import { PAGES, type Route, ROUTES, SETTINGS } from "./routes.ts";
  import { pagesClosed, sendToSetup } from "./setup/access.ts";
  import { settings, stats } from "./stores.svelte.ts";

  const route = $derived(getRoute());
  const localhostUrl = localhostAlternative();

  let triage = $state<ReturnType<typeof Triage>>();
  let twelves = $state<ReturnType<typeof Twelves>>();
  let shop = $state<ReturnType<typeof Shop>>();
  let setupPage = $state<ReturnType<typeof Setup>>();
  let settingsPage = $state<ReturnType<typeof Settings>>();
  let chooser = $state<ReturnType<typeof ViewChooser>>();

  const page = $derived.by(() => {
    if (route === "triage") return triage;
    if (route === "twelves") return twelves;
    if (route === "shop") return shop;
    return undefined;
  });
  const colorScheme = $derived(settings.value?.appearance.colorScheme);
  const eta = $derived(formatEta(stats.value?.rate.etaHours ?? null));
  const pageTitle = $derived(
    `${ROUTES.find((destination) => destination.route === route)?.label ?? "Setup"} – Digga`,
  );
  /** No load has finished: the library still needs its first, which the setup walks through. */
  const firstRun = $derived(stats.value !== null && stats.value.dump.loadedAt === null);
  const library = $derived({
    firstRun,
    loading: loadStatus.loading,
    recordsToDig: stats.value?.remaining ?? 0,
  });
  /** Until there is something to dig, the setup has the screen to itself. */
  const setupOnly = $derived(route === "setup" && pagesClosed(library));
  /** The setup has shown in this tab, so it has said why a load stopped. */
  let setupShown = false;
  /** The page Settings was opened from, which Esc in Settings goes back to. */
  let pageBeforeSettings: Route = "triage";

  let helpOpen = $state(false);
  const help = action(keys.help, () => (helpOpen = true));
  const commands = $derived<CommandGroup[]>([
    ...(page?.shortcuts() ?? []),
    ...(settingsPage?.shortcuts() ?? []),
    ...(setupPage?.shortcuts() ?? []),
    {
      title: "Pages",
      commands: [
        action(keys.views, () => chooser?.open(), !setupOnly),
        action(keys.settings, () => navigate("settings"), !setupOnly),
        help,
        action(
          { ...keys.back, label: "Return to previous view" },
          () => navigate(pageBeforeSettings),
          route === "settings",
        ),
      ],
    },
  ]);

  const helpGroups = $derived(helpFor(commands));

  // A clicked toolbar link must not keep focus: a later Enter would follow it again.
  const keepFocus = (event: MouseEvent) => event.preventDefault();

  onMount(() => {
    void settings.load();
    void loadStatus.check();
  });

  // A library without a finished load opens the setup, unless its first load is running.
  $effect(() => {
    if (!loadStatus.checked) return;
    if (route === "setup") setupShown = true;
    else if (sendToSetup(library, setupShown)) navigate("setup");
  });

  // Give the visible page's queue or shelf the first turn on the catalogue worker.
  const settingsReady = $derived(settings.value !== null || settings.error !== null);
  $effect(() => {
    if (route === "triage" && !settingsReady) return;
    void tick().then(() => stats.refresh());
  });

  $effect(() => {
    if (route === "triage" || route === "twelves" || route === "shop") pageBeforeSettings = route;
  });

  // tokens.css picks the root's color scheme from this attribute, which the server sets at first.
  $effect(() => {
    if (colorScheme) document.documentElement.dataset.colorScheme = colorScheme;
  });

  function onpaste(event: ClipboardEvent): void {
    const paste = commands.find((group) => group.paste)?.paste;
    if (!paste || document.querySelector("dialog[open]")) return;
    const link = pastedLink(event);
    if (!link) return;
    event.preventDefault();
    if (link.isVideo) paste(link.url);
    else page?.explain(NOT_A_VIDEO_LINK);
  }

  let shiftHeld = $state(false);
  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Shift" && !isTyping(event)) shiftHeld = true;
    if (event.defaultPrevented || event.isComposing) return;
    if (helpOpen) {
      if (eventShortcut(event) === keys.help.key && !event.repeat) {
        event.preventDefault();
        helpOpen = false;
      }
      return;
    }
    if (document.querySelector("dialog[open]")) return;
    if (isSelectAll(event) && !isTyping(event)) {
      event.preventDefault();
      return;
    }
    const key = dispatch(event, commands, (reason) => page?.explain(reason));
    if (key && route === "triage") triage?.highlight(key);
  }
</script>

<svelte:window
  {onkeydown}
  {onpaste}
  onkeyup={(event) => (shiftHeld = event.shiftKey)}
  onblur={() => (shiftHeld = false)}
/>
<!-- The setup names each of its steps itself. -->
<svelte:head>
  {#if route !== "setup"}<title>{pageTitle}</title>{/if}
</svelte:head>

<!-- Rubber-stamp ink for .stamp elements: speckled voids plus wobbly edges; finer for small stamps. -->
<svg class="defs" aria-hidden="true" width="0" height="0">
  <filter id="ink" x="-10%" y="-25%" width="120%" height="150%">
    <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="7" result="grain" />
    <feColorMatrix
      in="grain"
      type="matrix"
      values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 6"
      result="voids"
    />
    <feComposite in="SourceGraphic" in2="voids" operator="in" result="inked" />
    <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" result="warp" />
    <feDisplacementMap
      in="inked"
      in2="warp"
      scale="2.5"
      xChannelSelector="R"
      yChannelSelector="G"
    />
  </filter>
  <filter id="ink-fine" x="-10%" y="-25%" width="120%" height="150%">
    <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="11" result="grain" />
    <feColorMatrix
      in="grain"
      type="matrix"
      values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -8 6.4"
      result="voids"
    />
    <feComposite in="SourceGraphic" in2="voids" operator="in" result="inked" />
    <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="1" seed="5" result="warp" />
    <feDisplacementMap
      in="inked"
      in2="warp"
      scale="1.2"
      xChannelSelector="R"
      yChannelSelector="G"
    />
  </filter>
</svg>

<div class="app" class:shift-held={shiftHeld}>
  <header class="top">
    {#if setupOnly}
      <p class="title">Setting up</p>
    {:else}
      <div class="navigation">
        <ViewChooser bind:this={chooser} />
        <nav class="pages segments" aria-label="Pages">
          {#each PAGES as destination (destination.route)}
            <a
              href="#/{destination.route}"
              aria-current={route === destination.route ? "page" : undefined}
              onmousedown={keepFocus}
              onpointerenter={() => readAheadFor(destination.route)}
            >
              <Icon name={destination.route} />
              {destination.label}
            </a>
          {/each}
        </nav>
      </div>

      {#if stats.value || stats.error}
        <div class="counter">
          {#if stats.value}
            <p><b class="figures">{formatCount(stats.value.dug)}</b> dug</p>
            <p>
              <b class="figures">{formatCount(stats.value.remaining)}</b> to go{loadStatus.loading
                ? ", still loading"
                : ""}
            </p>
            {#if stats.value.remaining > 0 && !loadStatus.loading}
              <p class="eta">{eta ? `ETA ${eta}` : "ETA after a few verdicts"}</p>
            {/if}
            {#if stats.session > 0}<p class="session">
                +{formatCount(stats.session)} this session
              </p>{/if}
          {:else}
            <p class="error">Can't reach Digga</p>
          {/if}
        </div>
      {:else}
        <div class="counter ghosts" aria-hidden="true">
          <Ghost width="5.5em" />
          <Ghost width="7em" />
          <Ghost width="6.5em" />
        </div>
      {/if}
    {/if}
    <div class="tools">
      <button
        type="button"
        class="help"
        aria-label="Keys"
        title={help.label}
        aria-haspopup="dialog"
        aria-keyshortcuts={help.key}
        onmousedown={keepFocus}
        onclick={() => help.run()}
      >
        <Key label={help.key} size="sm" aria-hidden="true" />
      </button>
      {#if !setupOnly}
        {#if loadStatus.job}
          <LoadIndicator href={firstRun ? "#/setup" : "#/settings/library"} />
        {/if}
        <a
          class="settings"
          href="#/{SETTINGS.route}"
          aria-current={route === SETTINGS.route ? "page" : undefined}
          aria-keyshortcuts={SETTINGS.key}
          onmousedown={keepFocus}
        >
          <Icon name="settings" />
          {SETTINGS.label}
          <Key label={SETTINGS.key} size="sm" aria-hidden="true" />
        </a>
      {/if}
    </div>
    <p class="visually-hidden" role="status">{loadStatus.announcement ?? ""}</p>
  </header>

  {#if localhostUrl}
    <p class="origin-warning">
      YouTube refuses some videos on 127.0.0.1. Open <a href={localhostUrl}>{localhostUrl}</a> instead.
    </p>
  {/if}

  <main>
    <div class="page" hidden={route !== "triage"}>
      <Triage
        bind:this={triage}
        active={route === "triage"}
        preload={route === "settings" && stats.value !== null}
      />
    </div>
    {#if route === "twelves"}
      <div class="page"><Twelves bind:this={twelves} /></div>
    {:else if route === "shop"}
      <div class="page"><Shop bind:this={shop} /></div>
    {:else if route === "settings"}
      <div class="page"><Settings bind:this={settingsPage} /></div>
    {:else if route === "setup"}
      <div class="page"><Setup bind:this={setupPage} /></div>
    {/if}
  </main>
</div>

<HelpOverlay open={helpOpen} groups={helpGroups} onclose={() => (helpOpen = false)} />

<style>
  .defs {
    position: absolute;
    width: 0;
    height: 0;
  }
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  /*
   * The toolbar. In the desktop app it is also the title bar: the Window Controls Overlay
   * variables say where the window's own buttons are, and elsewhere their fallbacks add nothing.
   * Its empty space drags the window.
   */
  .top {
    position: relative;
    container: toolbar / inline-size;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 16px;
    min-height: 52px;
    padding-block: 8px;
    padding-left: max(24px, calc(env(titlebar-area-x, 0px) + 12px));
    padding-right: max(
      24px,
      calc(100vw - env(titlebar-area-x, 0px) - env(titlebar-area-width, 100vw) + 12px)
    );
    border-bottom: 1px solid var(--rule);
    background: var(--surface);
    user-select: none;
    -webkit-app-region: drag;
  }
  .top :global(:is(a, button)) {
    -webkit-app-region: no-drag;
  }
  .title {
    grid-column: 2;
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--fg-muted);
  }
  .navigation {
    display: flex;
    align-items: center;
    gap: 8px;
    justify-self: start;
  }
  .pages a,
  .settings {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: var(--text-sm);
    text-decoration: none;
    cursor: default;
    -webkit-user-drag: none;
  }
  .settings {
    padding: 5px 9px;
    border-radius: var(--radius);
    color: var(--fg-muted);
    font-weight: 500;
    transition:
      background-color var(--ease),
      color var(--ease);
  }
  .settings:hover,
  .settings[aria-current] {
    background: var(--rule);
    color: var(--fg);
  }
  .settings:active {
    background: var(--control-active);
  }
  .top :global(.key) {
    background: transparent;
    border-color: color-mix(in srgb, currentColor 22%, transparent);
    box-shadow: none;
    min-width: 1.6em;
    height: 1.6em;
    padding: 0 0.25em;
  }
  .counter {
    grid-column: 2;
    display: flex;
    align-items: baseline;
    gap: 14px;
    min-width: 0;
    color: var(--fg-muted);
    font-size: var(--text-sm);
    white-space: nowrap;
  }
  .counter p + p::before {
    content: "";
    display: inline-block;
    width: 1px;
    height: 1em;
    margin-right: 14px;
    vertical-align: -0.15em;
    background: var(--rule);
  }
  .counter b {
    font-weight: 600;
    font-size: var(--text-md);
    color: var(--fg);
    margin-right: 0.35em;
  }
  .error {
    color: var(--fg-error);
  }
  .help {
    padding: 4px;
    background: transparent;
    border: 0;
    color: var(--fg-muted);
  }
  .help:hover {
    color: var(--fg);
  }
  .tools {
    grid-column: 3;
    justify-self: end;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .origin-warning {
    padding: 8px 40px;
    border-bottom: 1px solid var(--rule);
    background: var(--accent);
    color: var(--on-accent);
    font-size: var(--text-sm);
  }
  .origin-warning a {
    font-weight: 600;
  }
  main {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .page {
    height: 100%;
  }
  /* Count only space left after the window controls. Keep the ETA and session accessible. */
  @container toolbar (max-width: 1132px) {
    .counter .eta,
    .counter:has(+ .tools :global(progress)) .session {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @media (max-width: 1180px) {
    .top {
      gap: 10px;
    }
    .tools {
      gap: 8px;
    }
    .pages a {
      padding-inline: 7px;
    }
    .counter {
      gap: 8px;
    }
    .counter p + p::before {
      margin-right: 8px;
    }
  }
  /* Keep the caption insets even on small displays with high scaling. */
  @media (max-width: 860px) {
    .top {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
    }
    .tools {
      margin-left: auto;
    }
  }
</style>
