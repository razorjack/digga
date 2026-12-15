# Connect to Discogs

You can listen and save decisions without an account. Open **Settings → Discogs**
to bring in records you own or want. Choose the access you need.

| Access                                                               | What you can do                                                        |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Username                                                             | Import a public collection, wantlist or list.                          |
| [Personal access token](https://www.discogs.com/settings/developers) | Read private entries and update the token owner’s wantlist from Digga. |

Save the username or token, check the account shown, then start the imports you want.
Digga checks a new token with Discogs before saving it. The monthly catalogue download
is separate from these imports.

## What changes on Discogs

**Want** (`A`) and **Grail** (`G`) save a verdict in Digga. With a token, Digga also
adds the displayed pressing to your Discogs wantlist. The wantlist note includes
the positions of tracks you marked Grail or Keep, followed by your record note,
up to 255 characters. Mark the tracks and write the note before saving the want.

Switching between Want and Grail keeps the pressing on the wantlist. Undoing an
addition or changing to another verdict can remove it. Digga leaves your collection
and custom lists unchanged. [Shop](shopping.md) saves choices locally.

**Alternative pressings** are optional. In Settings you can choose white labels,
promos or test pressings. Digga automatically adds qualifying vinyl pressings when
the master, track credits and mixes match. To inspect differences or find alternatives
for existing wants, use **Add alternative pressings…** in Twelves.

Digga checks the wantlist once at the start of a batch. Avoid adding the same
pressings on Discogs while the batch runs. Undo can remove those concurrent
additions along with Digga’s own.

**Maybe** (`M`) becomes available when you choose a Maybe list in Settings.
It saves a local decision. To put the record on the actual list, select it in
Twelves, press `O`, choose **Add to list** on Discogs, then choose **Check the list
again** in Twelves.

## When a want is missing

The **Want** and **Grail** shelves reflect your decisions. **Discogs wantlist**
shows the pressings Digga knows are on your account. A failed update leaves your
local verdict intact.

- For temporary failures, Digga retries after 5 seconds, 30 seconds and 2 minutes.
- For a token error, check the account and token in Settings first.
- To retry manually, select the record in Twelves and press its original key,
  `A` for Want or `G` for Grail. To retry several wants, filter the shelf first.
  **Add all** applies to the matching rows across all pages.

If you edited your collection or wantlist on Discogs, run that import again. A release
you removed on Discogs leaves the imported shelf. Digga remembers you’ve already
considered the record and keeps it out of the regular queue.

## Switch accounts

Each library holds imports for one Discogs account. **Remove imported data** clears
that account’s collection, wantlist and Maybe list from Digga. Your verdicts,
notes and marks stay. Nothing changes on Discogs. Remove the old token separately,
then connect the new account. To keep both sets of imports, use [separate libraries](cli.md#configuration).

## Token storage

Settings shows how Digga stores the token in `secrets.env` in your [library folder](library.md#find-your-files).
The desktop app uses Windows DPAPI, the macOS Keychain or a Linux keyring.
Without an available encryption service, Digga saves the token as plain text.
The browser version also saves tokens as plain text.

The CLI cannot read a token encrypted by the desktop app. The `DISCOGS_TOKEN`
environment variable overrides the saved token and prevents changes in Settings.
Use **Remove token** to delete a saved token locally. You can revoke the token
on Discogs.
