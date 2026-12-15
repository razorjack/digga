/** Where the page sends people. */

const REPOSITORY = "https://github.com/razorjack/digga";
const GUIDES = `${REPOSITORY}/blob/master/docs/user`;
const GUIDE = `${GUIDES}/README.md`;

export const LINKS = {
  repository: REPOSITORY,
  source: `${REPOSITORY}#run-from-source`,
  /** The newest release, with the three installers; GitHub lists every release until one is out. */
  releases: `${REPOSITORY}/releases/latest`,
  guide: GUIDE,
  keymap: `${GUIDES}/shortcuts.md`,
  macGuide: `${GUIDE}#macos-on-apple-silicon`,
  windowsGuide: `${GUIDE}#windows-x64`,
  linuxGuide: `${GUIDE}#linux-x64`,
  shopping: `${GUIDES}/shopping.md`,
  backups: `${GUIDES}/library.md#back-up-and-restore-your-library`,
  discogsChanges: `${GUIDES}/discogs.md#what-changes-on-discogs`,
  license: `${REPOSITORY}/blob/master/LICENSE`,
  discogsToken: "https://www.discogs.com/settings/developers",
};
