# Accessibility

Use [the axe helper and live region checks](../AUTHORING.md#accessibility-scans)
alongside keyboard and focus assertions. A passing scan alone cannot establish
that navigation works or a message was announced.

| Scenario                                                                                                     | Priority | Expected behavior                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [A11Y-01](../../../tests/e2e/specs/accessibility.e2e.ts)                                                     | P1       | Scan Triage playing, without audio and at queue end, help, scope picker, each shelf, Settings and setup including active and finished loads. Check named regions directly.   |
| [A11Y-02](../../../tests/e2e/specs/accessibility.e2e.ts)                                                     | P1       | All three player frames are inert and unreachable by Tab. Track, navigation and Skip clicks preserve page keys. On the slider, Space pauses and Right adjusts by one second. |
| [A11Y-03](../../../tests/e2e/specs/accessibility.e2e.ts)                                                     | P2       | Mount action, message and progress regions before updating them. Check the insertion log after a snooze, unavailable Maybe, saved note and completed catalogue update.       |
| [A11Y-04](../../../tests/e2e/specs/accessibility.e2e.ts) [navigation](../../../tests/e2e/specs/shell.e2e.ts) | P0, P1   | Check page titles on navigation and step-specific titles throughout setup.                                                                                                   |
| [A11Y-05](../../../tests/e2e/specs/accessibility.e2e.ts)                                                     | P2       | The picker action and Start digging declare Enter through `aria-keyshortcuts`.                                                                                               |
| [A11Y-06](../../../tests/e2e/specs/accessibility.e2e.ts)                                                     | P2       | At 1,100 px the header hides the estimate visually but keeps it in the accessibility tree.                                                                                   |

The full scan uses the dark scheme. Check light contrast separately for distinct
layouts. The remaining record shelves share the Everything table. Shop includes
its own scan in [SHOP-01](shopping.md).
