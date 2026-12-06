# APR-027 CH10 Route Media Audit

- pass: true
- candidates: 3
- bytes: 7155965
- technical import: true
- human visual approval: false
- release approval: false

- PASS APR027-IMG-001: three successful versioned route assets plus one preserved blocked no-asset attempt
- PASS APR027-IMG-002: route, art, music, target, source, authority, and hash identities are distinct
- PASS APR027-IMG-003: repo and built-in authority PNG bytes, dimensions, and SHA256 match
- PASS APR027-IMG-004: source and deterministic runtime export bind exact route art/music keys
- PASS APR027-IMG-005: shared route-selection result keeps the historical fallback key
- PASS APR027-IMG-006: technical import cannot fabricate human or release approval
- PASS APR027-IMG-007: media-pack carries exactly three technical-only APR-027 rows
- PASS APR027-IMG-008: runtime override resolves each route key to its exact distinct PNG
- PASS APR027-IMG-009: technical-import state remains separated from human and release gates
