# Wave 11 Toss Local Mobile Browser QA

## Scope

- Date: 2026-07-28 KST
- Viewport: 390 x 844
- Targets:
  - Vite production preview from `dist/toss`
  - Apps-in-Toss sandbox development command on port 5177
- This is local browser implementation evidence. It is not a substitute for QR/physical-device evidence.

## Verified

- The catalog renders one campaign with four internal Parts.
- Only P1 is enabled for a new `CampaignSaveV2`; P2-P4 remain disabled.
- Opening P1 changes history to `?part=P1`.
- The P1 iframe renders the actual CH01 briefing and objective list.
- Browser Back returns to the four-Part catalog and preserves the sequential lock state.
- The production preview and sandbox development route both reach the same P1 runtime.

## Defects found and fixed

1. The sandbox development route initially served the campaign shell inside the Part iframe because production-only `/parts/P1/part.html` was used.
   - Fix: dev uses `/part.html?part=P1` and the shared runtime reads the allowlisted Part query only when `VITE_PART_ID` is absent.
2. The sandbox development route initially returned HTML for runtime JSON because the Toss Vite server disabled the public tree.
   - Fix: `apps/toss/vite.config.ts` serves the existing root `public` directory in development.

## Remaining human/device gates

- Apps-in-Toss console ownership for `donggrolgamebook`
- QR launch on a physical device
- physical Back gesture/button behavior
- audio interruption/resume
- storage survival across suspend/terminate/relaunch
- real-person visual, voice, music, and blind-play evidence

All remaining gates stay false; this QA does not authorize release GO.
