# Shopping

Use `small-account` and a fake token. Add the seller’s pressing to the
wantlist through the public API. See [the shopping guide](../../user/shopping.md)
for how copies and prices differ from record verdicts.

| Scenario                                            | Priority | Expected behavior                                                                                                                                                                                                                 |
| --------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [SHOP-01](../../../tests/e2e/specs/shopping.e2e.ts) | P0       | Open Shop from Twelves and load the seller. Browse two matching copies without deciding, shortlist both, then keep one, remove the other and undo. Check subtotal, accessibility, listing handoff and persistence after relaunch. |
| [SHOP-02](../../../tests/e2e/specs/shopping.e2e.ts) | P1       | Open a saved seller by keyboard and play a copy. Abort one save. The error appears, selection and shortlist stay unchanged and retry succeeds without posting a Triage verdict.                                                   |
| [SHOP-03](../../../tests/e2e/specs/shopping.e2e.ts) | P1       | Refresh missing audio with `P`. Play the newly available video, verify the release API retained the link and check that selection and shortlist stayed unchanged.                                                                 |

## Completion contracts

Wait for the import job to finish and the shop queue to appear. A decision ends
after the PUT body finishes and the review area returns to `aria-busy="false"`.
Check failed saves in the existing alert. For audio refresh, wait for the POST
and the button’s busy state to clear, then check the current track and audible
fake video. After relaunch check the shortlist in the UI and shopping API.
