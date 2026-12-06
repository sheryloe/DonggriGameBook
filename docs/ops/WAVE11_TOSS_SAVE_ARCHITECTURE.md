# Wave 11 Unified Toss / CampaignSaveV2 Architecture

## Outcome

The Toss target is one app identity, `donggrolgamebook`, with four internal Part mounts. It does not register or expose four same-function Toss apps.

## Runtime layout

- `/index.html`: campaign catalog and save coordinator.
- `/parts/P1/part.html` through `/parts/P4/part.html`: four separately compiled mounts of the existing shared app runtime.
- `/runtime-content/*`: one shared content tree copied once into the Toss bundle.
- generated image/audio libraries are not duplicated into each Part mount. The three Wave 11 image canaries are runtime override-bound through the shared content tree, while MediaPack keeps human acceptance and release readiness false.

The catalog uses browser history when entering a Part, so WebView Back returns to the Part list before leaving the app. This is implementation evidence only; physical Back behavior remains a real-device gate.

## Unlock contract

Part 1 is always unlocked. Part N is unlocked only when Part N-1 is completed. Stored `unlocked_part_ids` are validated against a value derived from the ordered completed prefix, so a forged unlock list fails closed.

## CampaignSaveV2

`donggrol:campaign-save:v2` is the active key and `donggrol:campaign-save:v2:last-valid` is the recovery key.

The V2 validator requires:

- one ordered completed-Part prefix;
- one matching sequential unlock prefix;
- exact Part progress keys P1-P4;
- allowlisted lineage stats, flags, and relationship namespaces;
- exact five-ending allowlist for P4;
- no unknown secret or arbitrary lineage keys.

Before a valid active save is replaced, it becomes the last-valid recovery record. A malformed active record never mutates Part access; the reader uses a valid recovery record or a new P1-only save.

## Legacy migration

Migration reads only:

- `donggrol:campaign-handoff:v1`;
- the four exact existing `runtime-v3` storage keys.

The handoff must describe an adjacent Part transition and a contiguous lineage. Runtime migration accepts completion only at CH05, CH10, CH15, or CH20 with `campaign_complete: true`. Unknown ending IDs, non-contiguous lineage, or unapproved lineage keys reject the migration without deleting legacy data.

## Release boundary

Automated checks may prove contracts, migration behavior, bundle size, and browser-history wiring. They do not prove Apps-in-Toss appName ownership, physical Back, audio interruption, storage survival, lifecycle recovery, media quality, or release GO.
