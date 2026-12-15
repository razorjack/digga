# Design decisions referenced in code

Some comments use numbers from the original decision log. These numbers identify
the constraints that still apply. Document new behavior in the guide for the
affected component.

| Number   | Reason                                                                                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 38       | [Listen logging](architecture.md#playback-and-persistence) counts even a short play toward listening time without marking the tune heard.                              |
| 60       | A pointer click on a checkbox must not leave the page shortcuts unusable. Preserve keyboard focus for users who tab to controls.                                       |
| 62       | Order verdict changes and their wantlist updates so a slow addition cannot arrive after a later removal.                                                               |
| 70       | [Wantlist notes](../user/discogs.md#what-changes-on-discogs) put marked track positions first so truncation preserves the buying cue.                                  |
| 72       | [Shared videos](data-model.md#tunes-and-videos) follow the tune because positions can differ between pressings.                                                        |
| 90, 91   | [Coverage](architecture.md#from-releases-to-a-queue) recovers missing styles and undated records from relevant labels and artists without admitting all unknown years. |
| 151      | A [library lock](architecture.md#starting-and-stopping) names the owning app or server so the user knows which process to close.                                       |
| 152      | Use desktop encryption when available. Show the actual [storage mode](../user/discogs.md#token-storage) because a keyring may be unavailable.                          |
| 153      | Keep the SQLite prebuild shared by Electron, Node and workers. A native rebuild can break the other runtime.                                                           |
| 156      | Window close follows the same [quit path](desktop.md#window-lifecycle) so cancelling preserves the running job.                                                        |
| 158, 159 | The macOS [package](desktop.md#packaging) targets Apple silicon and uses an ad-hoc signature. Hardened runtime validation can reject an ad-hoc native module.          |
| 160, 161 | Ship server TypeScript in ASAR. Only the separate test build accepts debugger arguments.                                                                               |
| 165, 168 | The [desktop adapter](desktop.md#window-lifecycle) keeps job events and native dialogs available without importing Electron in the server.                             |
| 171      | Digga no longer imports browser history. Existing libraries and backups can still contain legacy jobs and `seen` verdicts.                                             |
| 174      | Leaving Settings with a changed draft prompts for a choice so page shortcuts cannot discard edits silently.                                                            |
