# Electron window and native integration

Run these scenarios through [the Electron host](../ELECTRON.md) on unpackaged
and inspectable builds. Use a disposable profile. The release executable has
a separate [health check](../../development/desktop.md#packaging).

## Startup and isolation

| Scenario                                            | Priority | Expected behavior                                                                                                                                                  |
| --------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [ELEC-01](../../../tests/e2e/specs/electron.e2e.ts) | P0       | Bind to a free port on 127.0.0.1 and open the window at localhost. Check the first record.                                                                         |
| [ELEC-02](../../../tests/e2e/specs/electron.e2e.ts) | P1       | Keep library and profile paths separate. Verify temporary home paths on Windows and open files on POSIX. Check token storage with the host’s configured key store. |
| [ELEC-11](../../../tests/e2e/specs/electron.e2e.ts) | P1       | The window’s user agent identifies Chrome and omits Electron and Digga.                                                                                            |
| [ELEC-13](../../../tests/e2e/specs/electron.e2e.ts) | P1       | Hold the first navigation. Check the main process and worker guards, then release the page with routes and fake playback installed.                                |
| [ELEC-14](../../../tests/e2e/specs/electron.e2e.ts) | P1       | Quit during startup with an import held. Check cancellation, clean server stop, process exit and absence of an error dialog.                                       |

## Window, links and menu

| Scenario                                            | Priority | Expected behavior                                                                                                                                                                    |
| --------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [ELEC-04](../../../tests/e2e/specs/electron.e2e.ts) | P1       | Discogs links and YouTube searches from Triage and Twelves use the native external opener. Only the original window remains.                                                         |
| [ELEC-05](../../../tests/e2e/specs/electron.e2e.ts) | P1       | An export completes through the download handler in the designated temporary folder.                                                                                                 |
| [ELEC-06](../../../tests/e2e/specs/electron.e2e.ts) | P2       | Library menu items open the relevant Settings tab. Start the job there and observe its result.                                                                                       |
| [ELEC-10](../../../tests/e2e/specs/electron.e2e.ts) | P2       | Apply the saved light or dark scheme before navigation. Saving a different scheme updates the native theme immediately.                                                              |
| [ELEC-17](../../../tests/e2e/specs/electron.e2e.ts) | P2       | Check caption insets on supported desktops and native decoration elsewhere. Resize and quit. Saved bounds match the actual window, including fractional scaling.                     |
| [ELEC-18](../../../tests/e2e/specs/electron.e2e.ts) | P2       | View switches pages and toggles help. Reload, developer tools and “development build” in Settings appear only in development. Windows and Linux hide the menu without Alt auto-hide. |
| [ELEC-19](../../../tests/e2e/specs/electron.e2e.ts) | P0       | On Windows, send native chords to the focused username field. Ctrl+Z edits text, Ctrl+2 navigates, Ctrl+/ toggles help and a modal blocks view changes.                              |

## Catalogue and shutdown

| Scenario                                            | Priority | Expected behavior                                                                                                                                           |
| --------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ELEC-07](../../../tests/e2e/specs/electron.e2e.ts) | P1       | Quit during download and load. Cancel preserves the window and work. Confirming stops both jobs.                                                            |
| [ELEC-08](../../../tests/e2e/specs/electron.e2e.ts) | P2       | Check progress, power management and notification intent during a background completion and a focused failure. Restore normal power behavior afterward.     |
| [ELEC-09](../../../tests/e2e/specs/electron.e2e.ts) | P2       | Select an existing file after cancelling the picker. Load in place without downloading or offering to delete the external file.                             |
| [ELEC-15](../../../tests/e2e/specs/electron.e2e.ts) | P2       | Choose another folder when space runs out. Persist it, handle a missing drive without recreating the folder and recover when it returns.                    |
| [ELEC-16](../../../tests/e2e/specs/electron.e2e.ts) | P2       | Quit during a download before loading begins. On relaunch explain the interruption and restart from the beginning. Explicit cancellation clears the notice. |

## Coverage limits

ELEC-03 is reserved for verifying token persistence with an unlocked, disposable
system keychain. The mock keychain used here does not exercise that interaction.
Window restoration calculations also have [unit tests](../../../tests/electron-window.test.ts)
because the host resizes each window on launch.
