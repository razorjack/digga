/** Where the page sends people. */

const REPOSITORY = "https://github.com/razorjack/digga";
const GUIDE = `${REPOSITORY}/blob/master/docs/GUIDE.md`;

export const LINKS = {
  repository: REPOSITORY,
  /** The newest release, with the three installers; GitHub lists every release until one is out. */
  releases: `${REPOSITORY}/releases/latest`,
  guide: GUIDE,
  keymap: `${REPOSITORY}/blob/master/docs/KEYMAP.md`,
  macGuide: `${GUIDE}#macos-on-apple-silicon`,
  windowsGuide: `${GUIDE}#windows-x64`,
  linuxGuide: `${GUIDE}#linux-x64`,
  shopping: `${REPOSITORY}/blob/master/docs/SHOPPING.md`,
  backups: `${GUIDE}#back-up-and-restore-your-library`,
  discogsChanges: `${GUIDE}#what-changes-on-discogs`,
  license: `${REPOSITORY}/blob/master/LICENSE`,
  discogsToken: "https://www.discogs.com/settings/developers",
};

export interface Platform {
  name: string;
  /** The only builds there are: no Intel Mac, no ARM on Windows or Linux. */
  machine: string;
  file: string;
}

export const PLATFORMS: Platform[] = [
  { name: "macOS", machine: "Apple silicon", file: ".dmg" },
  { name: "Windows", machine: "x64", file: ".exe" },
  { name: "Linux", machine: "x64", file: ".AppImage" },
];
