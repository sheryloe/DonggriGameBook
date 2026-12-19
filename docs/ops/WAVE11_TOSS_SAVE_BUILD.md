# Wave 11 Unified Toss Build Evidence

## Local build

- Command: `npm run build --workspace @donggrol/toss`
- Result: PASS
- Shell mounts: P1, P2, P3, P4

## Apps-in-Toss artifact

- Command: `npx ait build` from `apps/toss`
- Result: PASS
- App identity: `donggrolgamebook`
- Artifact: `apps/toss/donggrolgamebook.ait`
- Artifact bytes: `11,842,990`
- Artifact SHA-256: `9b0d2ffdf26ab89a3bc26a6e2a442d7e367a29f174b059872328601694cb6c9f`
- Prepared build bytes, including the raw Web build, AIT Web copy, RN compatibility bundles, and source maps: `62,600,707`
- Bundle ceiling: `94,371,840` bytes

The AIT build result is packaging evidence only. Console ownership, sandbox launch, QR launch, physical Back, audio interruption, storage survival, lifecycle recovery, and release GO remain false until real-device evidence exists.
