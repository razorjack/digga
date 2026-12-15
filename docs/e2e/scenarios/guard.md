# Test isolation

Use a second loopback listener owned by the test. Verify both the refusal and
the absence of a connection at the destination. See [process and browser isolation](../HARNESS.md#the-network-and-filesystem-guard).

| Scenario                                          | Priority | Expected behavior                                                                                                                                       |
| ------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [GUARD-01](../../../tests/e2e/specs/guard.e2e.ts) | P0       | Point oEmbed at the second listener and paste a video link. The server guard reports the refusal on stderr.                                             |
| [GUARD-02](../../../tests/e2e/specs/guard.e2e.ts) | P0       | In a web context, refuse a direct request, redirect and WebSocket to a second port. The listener receives nothing.                                      |
| [GUARD-03](../../../tests/e2e/specs/guard.e2e.ts) | P0       | Launch the Electron preload with a profile or library outside the declared test root. Exit with code 78, name the offending path and create no library. |

For GUARD-03 both locations must still be disposable. Create the profile before
the preload reads it. In a packaged run Chromium can create its own profile
files before the [packaged hold](../ELECTRON.md#the-packaged-app) releases.
Distinguish those files from any Digga library writes.
