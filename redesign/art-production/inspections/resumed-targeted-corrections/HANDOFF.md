# Targeted card-art handoff

Captured 2026-12-08T00:03:40.044Z in the relocated art worktree.

## Saved candidates

Five versioned raw PNGs from built-in image generation, with five provenance sidecars and five light/dark proofs. This batch has **zero independent passes and zero selections** at this checkpoint. The observations below are producer checks. Each sidecar carries the exact generation prompt, input paths, input and raw SHA-256, and proof location.

- **DDB-LOC-CORE-024 · Uniform Laundry Room v3**. Both gold arrows are gone. The washer, press, steam, drying rack and outgoing bin still read. Check the tight 2 px top and 1 px bottom margins at alpha above 8. [Raw](../../../full-library/art/ddb-loc-core-024__art-v3.png) · [Provenance](../../../full-library/art/ddb-loc-core-024__art-v3.json) · [Light/dark proof](ddb-loc-core-024__art-v3-light-dark.png).
  SHA-256 `d9fff47be224ea1e469a580208f8217c39ccbdeefcfd6d2a1590131bdb199821`.
- **DDB-LOC-CORE-039 · Policy Reference Library v3**. The cradle now shows two distinct closed volumes with separate page blocks. The sorter, brass slot and room silhouette are visible on both themes. [Raw](../../../full-library/art/ddb-loc-core-039__art-v3.png) · [Provenance](../../../full-library/art/ddb-loc-core-039__art-v3.json) · [Light/dark proof](ddb-loc-core-039__art-v3-light-dark.png).
  SHA-256 `d06081ce38e18952f13506d9af4b22a69be3470621888d52383b30d37278d2e7`.
- **DDB-CMB-CORE-015 · Empty Hands, Full Problems v4**. Used clean v2 as the edit target because v3 had colored alpha blocks. Both backgrounds look clear. The far hand reads four fingers and an opposed thumb. The near hand shows four tips and the thumb is still ambiguous in native detail. Keep it out of selection until anatomy review. [Raw](../../../full-library/art/ddb-cmb-core-015__art-v4.png) · [Provenance](../../../full-library/art/ddb-cmb-core-015__art-v4.json) · [Light/dark proof](ddb-cmb-core-015__art-v4-light-dark.png).
  SHA-256 `6234c61278373abcb0ed7bb47f5523f3256b50b16203aaa1047d1a8b28c0d11e`.
- **DDB-CMB-CORE-029 · Not Today, Gravity v4**. Both backgrounds look clear at proof scale. The v3 page remains under the deck. Verify upper-left transparency at native scale and compare against old Bob scenes before selection. [Raw](../../../full-library/art/ddb-cmb-core-029__art-v4.png) · [Provenance](../../../full-library/art/ddb-cmb-core-029__art-v4.json) · [Light/dark proof](ddb-cmb-core-029__art-v4-light-dark.png).
  SHA-256 `1287e46c86e06d1d356fb065b597116b43816ed1888f5e097ec7ce5b112e7442`.
- **DDB-ATK-CORE-048 · Refundable Elbow v2**. The floating palm was replaced by one visible connected receiving hand. Both backgrounds look clear. The tray still carries a second brass token, so this candidate needs a narrow tray edit to leave only the token in Alice’s palm. [Raw](../../../full-library/art/ddb-atk-core-048__art-v2.png) · [Provenance](../../../full-library/art/ddb-atk-core-048__art-v2.json) · [Light/dark proof](ddb-atk-core-048__art-v2-light-dark.png).
  SHA-256 `d09ca9d6ad06f69b98ef8f34a1d39474804ec25862435d7678a337d00efd18fc`.

For CMB015, the [native hand detail](ddb-cmb-core-015__art-v4-native-hands.png) shows the remaining question. The checked Bob anchors are [old002](../../../attacks/art/002-art-v1.png) and [old007](../../../full-library/art/ddb-atk-core-007__art-v3.png).

## Remaining work

- The current production manifest has **51 non-Boss slots awaiting selection**. The exact candidate file hashes in the recovery review were rechecked against disk for **47 earlier passes** and **4 earlier holds**. Those earlier passes belong to their listed versions. The four held slots are DDB-CMB-CORE-015, DDB-CMB-CORE-029, DDB-LOC-CORE-024, DDB-LOC-CORE-039. Each has a new raw above for independent review.
- The 47 earlier-pass IDs awaiting selection are DDB-CMB-CORE-043, DDB-CMB-CORE-045, DDB-CMB-CORE-049, DDB-CMB-CORE-051, DDB-CMB-CORE-053, DDB-CMB-CORE-054, DDB-CON-PPR-008, DDB-LOC-CORE-021, DDB-LOC-CORE-022, DDB-LOC-CORE-023, DDB-LOC-CORE-025, DDB-LOC-CORE-026, DDB-LOC-CORE-027, DDB-LOC-CORE-028, DDB-LOC-CORE-029, DDB-LOC-CORE-030, DDB-LOC-CORE-031, DDB-LOC-CORE-032, DDB-LOC-CORE-033, DDB-LOC-CORE-034, DDB-LOC-CORE-035, DDB-LOC-CORE-036, DDB-LOC-CORE-037, DDB-LOC-CORE-038, DDB-LOC-CORE-040, DDB-LOC-CORE-041, DDB-LOC-CORE-042, DDB-LOC-CORE-043, DDB-LOC-CORE-044, DDB-LOC-CORE-045, DDB-LOC-CORE-046, DDB-LOC-CORE-047, DDB-LOC-CORE-048, DDB-LOC-CORE-049, DDB-LOC-CORE-050, DDB-LOC-CORE-051, DDB-LOC-CORE-052, DDB-LOC-CORE-053, DDB-LOC-PPR-001, DDB-LOC-PPR-002, DDB-LOC-PPR-003, DDB-RIT-CORE-009, DDB-RIT-CORE-011, DDB-RIT-CORE-012, DDB-RIT-PPR-001, DDB-RIT-PPR-002, DDB-RIT-PPR-003. Exact paths, findings, and proofs are in the linked recovery review.
- Refundable Elbow is an additional selected-source repair. Its current v2 leaves a token in both Alice’s hand and the tray. The requested v3 would remove the tray coin, preserving the blank tray floor, the printed return marking and dashed route, Alice’s connected wrist and single palm token, and the approved Bob/Alice rendering. Its generation call was interrupted and the generator folder contained only the five outputs copied above at checkpoint time. No v3 was received or saved.
- The normalized export records 505 pieces. The newer recovery report records 550 live selected sources, with 411 passes, 28 holds, 70 pending and 41 retained portraits. The export and the live sources are distinct snapshots. Use the recovery report for the additional held existing art, exact proof hashes and open review conflicts.

[Production manifest](../../manifest.json) · [Normalized export index](../../../artwork/manifest.json) · [Latest recovery review](../../reviews/recovery-card-art-09/results.json).

Independent review and parent selection remain pending. No Git, deployment, global model edits, or output replacements were performed.
