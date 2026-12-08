# P2-P4 Human Evidence Spine Audit

- pass: true
- status: `guarded_importer_ready_human_evidence_pending`
- source packet: `9d431d5d8bbc7adddb1bf7e8d450472714580863a1d267d571cb9560397e2bf8`
- human evidence proven: false
- scorecard recompute allowed: false
- public/app/release GO: `false/false/false`

| Check | Pass | Detail |
| --- | --- | --- |
| HUMAN-SPINE-001 | true | kit source packet matches current audio manifest, voice, music, visual, content, and scorecard hashes |
| HUMAN-SPINE-002 | true | three strict-schema templates 3/3 |
| HUMAN-SPINE-003 | true | Part templates exactly cover current audio, visual, blind-play, and device contracts |
| HUMAN-SPINE-004 | true | 94 independent rows are exact: P2 35, P3 20, P4 39; BGM 24, SFX 18, voice 40, scene voice 12 |
| HUMAN-SPINE-005 | true | operator kit, guarded importer, spine audit, and negative audit commands are registered |
| HUMAN-SPINE-006 | true | generated templates cannot claim human evidence, score recompute, or GO |
| HUMAN-SPINE-007 | true | any accepted Part audit must match the current packet and keep every GO false |

| Part | Audio (B/S/V) | Missing (B/S/V/SV) | Visual | Blind | Device modes | Accepted import |
| --- | --- | --- | ---: | ---: | --- | --- |
| P2 | 35 (7/4/12/12) | 7/0/12/12 | 26 | 3 | web_pwa, toss_webview | false |
| P3 | 20 (5/4/11/0) | 5/0/11/0 | 38 | 3 | web_pwa, toss_webview | false |
| P4 | 39 (12/10/17/0) | 12/0/11/0 | 45 | 3 | web_pwa, toss_webview | false |

