# Digga

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/digga-mole-dark.png">
  <img align="right" src="docs/assets/digga-mole-light.png" alt="Digga’s mole in headphones, holding a record" width="120">
</picture>

**Dig through Discogs by ear.** Pick a style and a few years. Digga lines up the records, plays
the YouTube videos linked on Discogs and remembers where you left off. It runs on your desktop
or in your browser.

Maybe you’re after a tune you heard on the radio in 2001. You remember the bassline and you’re
pretty sure it was on Moving Shadow. Press `/`, pick the label and listen through its back catalogue.

[Desktop releases](https://github.com/razorjack/digga/releases) · [Get started](#get-started) · [Run from source](#run-from-source) · [Keyboard shortcuts](docs/user/shortcuts.md)

<br clear="right">

![Triage playing Thunder from Dom & Roland’s Industry on Moving Shadow, with the tracklist on the left and Aquasky up next](docs/assets/screenshots/triage.webp)

_The screenshots show real records and videos. The accounts, listings, prices, ratings and the rest of the catalogue are examples._

## Listen in Triage

Press `Space` to start. By default, you’ll come in halfway through the track. Press `↓` to try the
next one or `↑` to go back. The number keys jump around the track. For example, `7` takes you
70% of the way through. Digga gets the next record ready while you listen.

| Key | Action       | What happens                                                                                   |
| --- | ------------ | ---------------------------------------------------------------------------------------------- |
| `A` | Want         | Save the record in Twelves.                                                                    |
| `G` | Grail        | Flag a want you’ve been hunting for.                                                           |
| `M` | Maybe        | Save it locally after you [choose a Maybe list](docs/user/discogs.md#what-changes-on-discogs). |
| `R` | Reject       | Take the record out of the queue.                                                              |
| `S` | Skip once    | Move on and leave this record in the queue.                                                    |
| `L` | Listen later | Set it aside on the Snoozed shelf in Twelves.                                                  |
| `U` | Unplayable   | Save it on the No audio shelf.                                                                 |
| `Z` | Undo         | Go back one choice at a time.                                                                  |

With a Discogs token, **Want** and **Grail** also add the pressing to your Discogs wantlist.
Digga includes your record note and the positions of tracks you marked Keep or Grail.
Press `Z` to take it back off the list.

**Missing audio?** Press `P` to check Discogs for newer videos and prices. Or press `Y` to search
YouTube, copy a video link and paste it into Digga to play it. Press `?` on any page to see its keys.

## Find that B-side again

**Twelves** (`V` then `2`) puts your finds alongside your imported Discogs collection and wantlist.
Press `/` to filter by artist, title, label or catalogue number. Select a record and press
`Enter` to hear it again, or `E` to jot down where you first heard it.

If it’s the B-side you’re after, press `Shift+A` while it plays in Triage. Digga remembers the
moment you marked. Select the track on the **Tracks** shelf and press `Enter` to go straight back
to it.

![Twelves sorted by newest, with Planet Dust marked as a grail and a note about hearing it on a Grooverider tape](docs/assets/screenshots/twelves.webp)

## See what one seller has

Found a record you want to buy? Once you’ve imported your Discogs wantlist, open **Shop** (`V` then `3`)
and enter the seller’s username to see what else they have on your list. Digga matches exact
pressings and shows each copy’s price, grading and seller comments. The audio comes from videos
of the release.

In Shop, `A` adds a copy to your shortlist and `R` rejects it. Press `S` to browse without deciding. Neither changes your wantlist.
Check the subtotal, then open the listings on Discogs for shipping, taxes and checkout.

![Shop showing a copy of Dylan’s Voodoo Doll / Bitch, its price and condition, and three shortlisted records totalling £56](docs/assets/screenshots/shop.webp)

## Get started

Look for the Apple silicon `.dmg`, Linux x64 `.AppImage` or Windows x64 `.exe` on
[GitHub Releases](https://github.com/razorjack/digga/releases).
The Windows installer is unsigned. [Check the download](docs/user/README.md#windows-x64) before running it.
See the [desktop installation guide](docs/user/README.md#install-the-desktop-app) for your system,
or [run Digga from source](#run-from-source) in a browser or desktop window.

Allow about **20 minutes** for setup. The full monthly Discogs catalogue is **over 10 GB**.
The screenshots below use a 2 MB sample. Digga shows the download size and your free space
before you start. If you already have the releases file, you can choose it in the desktop app.

1. **Get the catalogue.** Start the download. You can finish the next two steps while it runs.
2. **Connect to Discogs** if you’d like to import your collection and wantlist. Digga skips records
   you already own or want. A username works for public imports. Use a
   [personal token](https://www.discogs.com/settings/developers) to update your wantlist as you dig.
   You can skip this step entirely.
3. **Pick your sound.** Choose styles and a year range. The chart shows how many releases you’ll
   find each year. Leave **Vinyl only** on for records or turn it off to hear other formats too.
4. **Fill the crate.** Choose **Start digging** once 500 records are ready, or as soon as a smaller
   selection finishes loading. Digga saves your choices from the first record.

![Pick your sound with Drum n Bass selected, a search for Jungle and the years 1998 to 2002 highlighted on the chart](docs/assets/screenshots/setup-sound.webp)

<details>
<summary>See how the crate fills up while you listen</summary>

![Fill the crate at 62% with 12,233 records ready and Start digging already available](docs/assets/screenshots/setup-crate.webp)

</details>

## Change what you hear

Press `,` to open **Settings**. Under **Digging**, narrow the queue by year, country or format.
You can listen in catalogue order, shuffle the queue daily, or skip tunes you’ve already heard
on other releases. Save your filters to update the queue straight away.

To add a style or load more years, open **Settings → Library**. You can reuse the catalogue file
you downloaded. When you update to a new monthly catalogue, press `/` in Triage and choose
**New in the last load** to hear just the additions.

<details>
<summary>See the queue filters in Settings</summary>

![Digging settings for vinyl from 1998 to 2002, with two labels hidden and 17,974 records left to hear](docs/assets/screenshots/settings.webp)

</details>

## Your library

Your catalogue, listening history, verdicts and notes live on your computer. You’ll need an internet
connection to play YouTube videos and use Discogs. You can dig without a Discogs account.

**Settings → Backups** shows where Digga keeps its daily backups and lets you export your finds as
CSV or JSON. To protect your history if you lose the drive, copy your decisions backup to another
device. See [backups and recovery](docs/user/library.md#back-up-and-restore-your-library) and
[what Digga sends to Discogs](docs/user/discogs.md).

## Run from source

Use **Node.js 24** with **npm 11.16.0 or a newer 11.x**. CI uses Node 24.18.0 (`.nvmrc`).
On Windows, see [PowerShell setup](docs/development/README.md#windows-development) for installation and troubleshooting.

```sh
git clone https://github.com/razorjack/digga.git
cd digga
npm ci
npm run electron:dev
```

This builds the frontend and opens a desktop window. The first run downloads Electron.
For the browser version, quit the desktop app, run `npm run build` and then `npm run serve`.
Open [http://localhost:3456](http://localhost:3456). Use `localhost` because some YouTube videos
won’t play on an IP address. Next time, just run `npm run serve`.

Both versions share your library. [Use a temporary library](docs/development/README.md#temporary-library) when
experimenting.

- [User guide](docs/user/README.md) · [All documentation](docs/README.md)
- [Development and testing](docs/development/README.md) · [Contributor guide](AGENTS.md)
- [Architecture](docs/development/architecture.md) · [Data model](docs/development/data-model.md) · [Interface guidelines](docs/development/interface.md)

## License

[MIT](LICENSE)
