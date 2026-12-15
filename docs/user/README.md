# Digga user guide

[Install](#install-the-desktop-app) · [First run](#load-your-first-catalogue) · [Shortcuts](shortcuts.md) · [Discogs](discogs.md) · [Shop](shopping.md) · [Backups](library.md) · [Command line](cli.md)

## Install the desktop app

Check [GitHub Releases](https://github.com/razorjack/digga/releases) for a build for your computer.
Each release includes a `SHA256SUMS` file for checking the downloads. You only need Node.js if
you [run from source](../../README.md#run-from-source) or use the [command line](cli.md).
To see which version you have, open **Settings → General**.

Choose [macOS](#macos-on-apple-silicon), [Windows](#windows-x64) or [Linux](#linux-x64).

### macOS on Apple silicon

Open `Digga-<version>-macos-arm64.dmg` and drag Digga to Applications. The app is ad-hoc signed and hasn’t been notarized
by Apple.

If macOS 15 or later blocks Digga on first launch, choose **Done**. If you trust the copy you downloaded, open
**System Settings → Privacy & Security**, find Digga under Security and choose **Open Anyway**.
Confirm when prompted. These steps haven’t been verified with a downloaded release.

When you save or use a Discogs token, macOS may ask for access to **Digga Safe Storage** in
Keychain. A new build may ask again. If you decline, Digga can’t read the saved token.

### Windows x64

1. Download `Digga-<version>-windows-x64.exe` and `SHA256SUMS` from the **same**
   [Digga release](https://github.com/razorjack/digga/releases). You don’t need Node.js or administrator access.
2. In the download folder, open PowerShell and run the commands below. Replace `0.9.0` with the
   version in the filename. The two hashes should match, ignoring letter case. If they differ or
   the second command finds no entry, stop and check the download.

   ```powershell
   $file = 'Digga-0.9.0-windows-x64.exe'
   (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
   Select-String -LiteralPath .\SHA256SUMS -SimpleMatch $file
   ```

3. If you trust the release, double-click the installer. It installs Digga for your Windows
   account and opens it. Next time, find **Digga** in Start. You can pin it to the taskbar.

**The installer is unsigned.** The hash checks your file against the release. Windows still
shows an unverified publisher and [SmartScreen or Smart App Control](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation)
may warn or block installation. Leave protection enabled. If installation is blocked, see
[running from source](../../README.md#run-from-source) or ask the administrator of a managed PC.

**Updating and removing Digga.** Let any catalogue job finish, close Digga and run the new
installer. Updates are manual. To uninstall, find Digga under **Settings → Apps → Installed apps**.
Uninstalling leaves your [library and downloads](library.md) in place, including the saved
token. To remove the token, use **Settings → Discogs → Remove token** in Digga before uninstalling.

### Linux x64

Download the `.AppImage`. In the download folder, replace `<version>` with the version you downloaded.

```sh
chmod +x "Digga-<version>-linux-x64.AppImage"
"./Digga-<version>-linux-x64.AppImage"
```

If the app reports that FUSE 2 is missing, the package is `fuse-libs` on Fedora, `libfuse2` on
Debian or older Ubuntu releases, and `libfuse2t64` on Ubuntu 24.04. You can also run the AppImage
with `--appimage-extract-and-run`.

## Load your first catalogue

Allow about 20 minutes for setup. The monthly Discogs releases file is over 10 GB even
if you only want one style. Digga downloads the whole file and saves the releases that
match your choices in a local database.

1. **Get the catalogue.** Check the download size and free space. In the desktop app you
   can choose another drive or open a releases file you already have.
2. **Connect to Discogs** while the file downloads. Import your collection and wantlist
   to skip records you already own or want. You can [connect later](discogs.md) or use
   Digga without an account.
3. **Pick your sound.** Search for a style and choose the years you want to hear.
   Turn off **Vinyl only** to include other formats. The chart estimates releases.
   Several releases can be pressings of the same record.
4. **Fill the crate.** Choose **Start digging** when 500 records are ready, or when
   a smaller selection finishes loading. Keep Digga open until the load finishes.

If the download stops, retry it from setup. Digga starts an incomplete download over.
If only the load stopped, you can reuse the complete file. Digga scans it from the
beginning and keeps your saved decisions.

![The style picker with a year range selected](../assets/screenshots/setup-sound.webp)

## Listen to a record

In **Triage**, press `Space` to play. Digga starts halfway through the track by default.
Press `↓` for the next track, `↑` to go back or `7` to jump to 70% of the video.
You need an internet connection to play YouTube videos.

- Press `A` to save a want or `G` for a grail. Both can [update your Discogs wantlist](discogs.md#what-changes-on-discogs).
- Press `S` to pass without deciding, `L` to save the record for later or `R` to reject it.
- Press `Z` to undo a mistake. Digga saves decisions as you go.
- Press `?` for the [keys available on this page](shortcuts.md).

A verdict applies to all pressings grouped under the same Discogs master. A release
without a master gets its own verdict. To remember a particular moment, press
`Shift+A` while the track plays. You can still listen to the rest of the record.

**No playable video?** Press `P` to check Discogs for newer links. Or press `Y`,
copy a video link from YouTube and paste it into Digga. Press `U` to set the record
aside on the **No audio** shelf. You can paste a link there later.

## Find a record again

Press `V` then `2` for **Twelves**. Press `/` and type part of a title, artist, label or
catalogue number. Press `Enter` to leave the search field, then `Enter` on a row to
play it. On the **Tracks** shelf (`8`), playback starts at the moment you marked.

To compare copies for sale, [open Shop](shopping.md) with `V` then `3`.

## Change what comes up next

Press `/` in Triage to hear a single label, artist or imported seller. Press `Esc` to
return to the full queue. Both queues use the filters you saved in Settings (`,`).

| To change                                      | Where to go | When it takes effect                                                 |
| ---------------------------------------------- | ----------- | -------------------------------------------------------------------- |
| Years, styles, formats or countries you hear   | **Digging** | Save to filter the records already in your library.                  |
| Playback position, seek length or queue order  | **Digging** | Save the new settings.                                               |
| Styles or years Digga keeps from the catalogue | **Library** | Save and load the file again. Existing releases stay in the library. |

For example, if you choose 1998–2002 in setup, Digga normally loads 1995–2005.
To hear 1997, change the filter in **Digging**. To hear 1990, extend the range
in **Library**, reload the catalogue, then include 1990 in **Digging**.

## Update the catalogue

In **Settings → Library**, choose **Update the catalogue** to download, verify and
load the latest monthly file. Digga reuses a file it already has. **Download only**
saves it for later. **Load** reads a file by name or full path.

Press `/` in Triage and choose **New in the last load** to hear the additions.
Digga keeps older releases even if they disappear from a later file.

Once loading finishes you can delete the download in **Library** to free space.
Keep it if you expect to load more styles soon. Your [library and backups](library.md)
are separate from the download.
