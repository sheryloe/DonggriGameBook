# AGY T-036 Mobile/Toss Capture Console Review Prompt

You are reviewing DonggrolGameBook Part 1 as an external senior mobile game/app-game story and release reviewer.

Context:
- Root workspace: `G:\Donggri_DevDrive`
- Repo: `G:\Donggri_DevDrive\repos\DonggrolGameBook`
- Active spec: `20260529-donggrolgamebook-part1-extraction-quality-v1`
- Current scorecard: `954/1000`, `16/20` floor-proven.
- Remaining manual-only proof gaps: `950-05`, `950-14`, `950-17`, `950-20`.
- Public GO must remain false until real human TTS/BGM listening, physical mobile/Toss-like capture proof, filled evidence import, post-manual review, and final completion path all exist.

Review objective:
1. Review the new T-036 Mobile/Toss capture console and its chain.
2. Decide whether it safely reduces the evidence/assumption problem without fabricating proof or inflating scores.
3. Identify any blocker that would prevent eventually moving all 20 scorecard items to `48/50+` proven.
4. Analyze whether the project should still try Toss in-app first, or stay web-first until proof is stronger.
5. Give a 10-step remaining strategy to reach all-items 950+ honestly.

Primary files to inspect:
- `scripts/write-part1-mobile-toss-capture-console.mjs`
- `scripts/audit-part1-mobile-toss-capture-console.mjs`
- `docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json`
- `docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json`
- `docs/ops/PART1_MANUAL_GO_KIT.md`
- `docs/ops/PART1_950_MANUAL_SESSION_PACKET.md`
- `docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.md`
- `docs/ops/PART1_COMPLETION_PATH_AUDIT.json`
- `docs/ops/PART1_950_SCORECARD_AUDIT.json`
- `docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json`

Local verification facts:
- `npm run ops:part1:mobile-toss-capture-console`: pass, schema emitted, current challenge `DGB-P1-1EB50C13CEAE51A2`, primary URL `http://192.168.219.108:5173/?manualCapture=1`.
- `npm run qa:part1:mobile-toss-capture-console`: pass, status `console_ready_for_operator_capture`, Public GO false, autofill false, ready-for-manual-import false, physical Toss proven false.
- `npm run qa:part1:mobile-toss-capture-console-negative`: pass, rejects autofill, false-GO, stale challenge, missing `manualCapture=1`, and network/write surfaces.
- `npm run qa:part1:manual-go-kit`: pass.
- `npm run qa:part1:950-manual-session-packet`: pass.
- `npm run qa:part1:950-manual-session-packet-negative`: pass.
- `npm run qa:part1:950-manual-execution-preflight`: pass.
- `npm run qa:part1:950-manual-execution-preflight-negative`: pass.
- `npm run qa:part1:completion-path`: pass with `overall_status=path_verified_real_evidence_pending`, `automatic_path_pass=true`, `release_go_pass=false`, `remaining=5`.
- `npm run qa:part1:950-scorecard`: pass, `954/1000`, `16/20`, manual-only below floor `4`, Public GO false.
- `npm run qa:part1:release-candidate`: pass after manifest refresh, `candidate_fresh=true`, `release_go_allowed=false`.
- `npm run qa:part1:final-evidence-closure`: 52 internal steps pass, but final `pass=false` because real manual evidence is still missing. This is expected and must not be treated as a defect unless you find a chain bug.

Please output in Korean:
- Findings first, ordered by severity.
- Then concise verdict.
- Then the exact remaining 10-step strategy.
- Do not suggest fabricating manual evidence or marking Public GO true.
