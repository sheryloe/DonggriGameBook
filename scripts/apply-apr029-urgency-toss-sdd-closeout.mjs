import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const apply = process.argv.includes("--apply");
const repoRoot = process.cwd();
const specRoot = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260714-donggrolgamebook-part1-4-950-quality-spine-v1";

const evidenceAppend = `## APR-029 Actual-State Urgency And P1 Toss Closure (2026-08-02)

- The user's acceptance criterion was treated as a gameplay-state problem: a run must expose an actual loss, an irreversible lock, and a later structured readback instead of relying on urgent-sounding prose, fake countdowns, or synthetic progress bars.
- Exactly three bounded cross-review agents completed: \`apr029_audio_runtime\`, \`apr029_completion_gap\`, and \`apr029_toss_evidence\`. Their independent findings produced the CH20 semantic-audio evaluator correction, defeat/P3 pre-entry confirmation, and the P1 Toss runtime fixes below. No additional subagent was spawned.
- Common urgency runtime: \`test-apr029-narrative-urgency.ts\` passes 15 cases with fake countdown \`0\`, synthetic progress \`0\`, defeat carry \`1\`, P3 pre-entry false alerts \`0\`, and actual-state signals for P1-P4. Defeat lifetime passes \`46/46\` combats plus \`5/5\` mutations; P3 entry initialization passes with \`4/4\` mutations.
- Chapter gameplay-state evaluator: CH01-CH20 hooks \`20/20\`, actual loss \`20/20\`, irreversible lock \`20/20\`, selected-decision lock \`20/20\`, structured/terminal readback \`20/20\`, and semantic spine \`20/20\`. Selected-decision loss is \`19/20\` because CH20's verdict locks a semantic ending while its actual loss is carried elsewhere in the reachable finale graph. Five adversarial graph/semantic mutations pass.
- P1 consequence chain: eight cross-chapter contracts pass \`8/8\`; six extraction outcomes are grounded in actual effects \`6/6\`; destination stat reapplication is \`0\`. The dedicated P1 event runner now fails closed on malformed \`effect.meta.if\`, applies only the true branch, and exposes \`widget_state.route_summary\` through a visible \`RouteSummaryReceipt\`. Runtime true/false, SSR DOM, and integration checks pass \`6/6 + 2/2 + 2/2 + 2/2\` with false overwrite \`0\`.
- Toss P1 entry defect found during browser preflight: \`apps/toss/index.html\` loads \`/src/main.tsx\`, while both dev and build plugins previously replaced the nonexistent \`/src/part-main.tsx\`. A shared fail-closed transform now replaces the actual entry exactly once. Toss tests pass \`35/35\` and Toss typecheck passes.
- Automated local Chrome evidence attempt \`2026-08-02T09-33-40-165Z\` is stored at \`output/apr029-p1-toss-readback-mobile/2026-08-02T09-33-40-165Z\`. Four samples pass across 360, 390, and 430 px with a forced 96 px ad-rail layout stress: no horizontal overflow, route-summary/ad overlap, or audio-control/ad overlap; all minimum choices are at least 44 px. The four screenshot hashes are \`39561c1d...63bc\`, \`fc389cb5...acb6\`, \`ed1423b0...092e\`, and \`f019c4d8...f9dd\`. The report explicitly records \`physical_device=false\`, \`human_observation=false\`, and \`production_ad_rendered=false\`.
- The hardened browser runner creates a unique attempt directory, binds screenshot bytes and SHA-256, and removes only its own \`donggrol-apr029-p1-toss-*\` OS-temporary profile. Post-run temporary-profile count is zero. The earlier fixed-output profile remains preserved at \`output/apr029-p1-toss-readback-mobile/chrome-profile-13920\`: 385 files, 35,632,288 bytes; no deletion was authorized.
- Current full Wave 12 passes executable-command checks, listening-console self-test, private validation, four-Part typecheck, urgency/readback/audio/score/BGM contracts, image runtime positive and negative suites, CH01-CH20 campaign \`12/12\`, chapters \`20/20\`, endings \`20/20\`, and all seven campaign mutations. It then exits nonzero at the correct protected boundary: P1-P4 seals \`draft\`, campaign 970 false, integrated AIT false.
- Current technical media state remains honest: Voice \`6/54\` generated and technical-only; P2-P4 BGM \`0/24\`; current candidate images P1/P2/P3/P4 \`26/19/19/16\` are technically bound but root human visual approval remains false. No human listening/casting, blind-play, physical-device, release GO, Part QA bundle, or integrated AIT was created.
- Final observed repo authority for this transition: \`main@76e741cc4ce6eca21ee06772c90c9497c60d2121\`; 1,111 porcelain entries (55 tracked / 1,056 untracked), 54,096 LF-normalized bytes, SHA-256 \`0996a516976b5895cddff513a661db8837106525f1355bd2f78a4136bbfb5921\`. Commit, push, deploy, branch mutation, deletion, protected score uplift, bundle, and AIT did not occur.
`;

const handoffAppend = `## APR-029 Urgency And Toss Handoff (2026-08-02)

Operational state is \`committed-precleanup / automatic-verified / human-media-device-evidence-pending\`. The implementation no longer treats calm wording as the only tension signal: all 20 chapters have a reachable actual loss, irreversible lock, and next-chapter or terminal readback, and P1 Toss now renders the named consequence from the correct conditional branch.

Completed automatic boundary:

- T-126 is complete. Command aliases, Voicebox doctor timing, and adversarial command checks are repaired.
- P1 Toss conditional effects, visible consequence receipt, actual index entry selection, 35/35 shell tests, typecheck, and 360/390/430 px ad-rail layout stress are complete.
- Current Wave 12 reaches the protected completion-seal gate after campaign \`12/12\`; it does not fail earlier on content, TypeScript, image runtime, urgency, or Toss regressions.

Remaining dependency order:

1. T-127: a real attributable person must listen to all six P4 Voicebox canaries, decide casting/quality, export the exact bound record, and pass the importer. Blanket approval is not a listening observation.
2. T-128: only after that import, generate remaining Voice in order P4 11 -> P3 11 -> P2 12 -> P1 14, preserving versioned outputs and closing technical plus full-length human listening/casting for all 54 anchors.
3. T-129: provide/import 24 compliant BGM files and complete full-length scene-fit listening; generated count is currently 0/24.
4. T-130: complete exact-hash visual review, independent blind play, Web/PWA physical sessions, Toss WebView 360-430 px sessions, native Back/SaveV2, and real ad callback/blackout checks. The current Chrome report is technical evidence only.
5. T-131: recompute 20-row release scores only after accepted evidence, promote each seal only at 950+, create each non-deployed Part QA bundle, require campaign 970, then create integrated AIT once and perform post-bundle QR checks.

Do not create a Part bundle or AIT while seals are draft. Do not convert the automated Chrome run, technical image integration, or generated audio into human approval. Preserve \`output/apr029-p1-toss-readback-mobile/chrome-profile-13920\` until the user explicitly approves its exact 385-file / 35,632,288-byte deletion scope.
`;

const specs = [
  {
    path: path.join(specRoot, "metadata.md"),
    sha256: "50ff3b6ba3140c77bef8c4ccaa11888b30917e2e099320c7d4d63ca697565afc",
    replacements: [
      [
        `- operational_state: \`applying / automatic-command-repair-and-real-evidence-runway\``,
        `- operational_state: \`committed-precleanup / automatic-verified / human-media-device-evidence-pending\``
      ],
      [
        `- frozen_dirty_fingerprint: 1,034 porcelain entries (55 tracked / 979 untracked), 49,983 normalized bytes, SHA-256 \`53ab3ce8da49283e723ed08f7df3b0b56d3db7c21837ed85ffe5d98377f970b7\`
- scope:`,
        `- frozen_dirty_fingerprint: 1,034 porcelain entries (55 tracked / 979 untracked), 49,983 normalized bytes, SHA-256 \`53ab3ce8da49283e723ed08f7df3b0b56d3db7c21837ed85ffe5d98377f970b7\`
- current_dirty_fingerprint: 1,111 porcelain entries (55 tracked / 1,056 untracked), 54,096 LF-normalized bytes, SHA-256 \`0996a516976b5895cddff513a661db8837106525f1355bd2f78a4136bbfb5921\`
- automatic_closeout: actual-state urgency \`20/20\`; P1 conditional consequence readback; Toss tests \`35/35\`; automated 360/390/430 px layout stress \`4/4\`; current campaign \`12/12\`; completion seals remain draft by design
- scope:`
      ]
    ]
  },
  {
    path: path.join(specRoot, "tasks.md"),
    sha256: "8b19e6e81e44ae8f61bdd3bf2853d42618dbbb6da28bb2b4dc98f9eb1e868538",
    replacements: [
      [
        `- [ ] T-126 Freeze APR-029, repair the broken executable command aliases and Voicebox doctor timeout, and add adversarial command-contract checks before any production execution.`,
        `- [x] T-126 Freeze APR-029, repair the broken executable command aliases and Voicebox doctor timeout, and add adversarial command-contract checks before any production execution. Current command contract and three mutations pass.`
      ],
      [
        `- [ ] T-127 Serve and validate the P4 six-line operator console through a bounded localhost surface; accept only an attributable real export, and keep \`next_batch_allowed=false\` until import passes.`,
        `- [ ] T-127 Serve and validate the P4 six-line operator console through a bounded localhost surface. Automatic server/path checks pass, but no attributable real listening export is accepted; \`next_batch_allowed=false\` remains enforced.`
      ],
      [
        `- [ ] T-128 After T-127 passes, generate Voice strictly P4 11 -> P3 11 -> P2 24 -> P1 14 with versioned non-overwrite outputs, technical acoustic/hash checks, and separate human listening/casting gates.`,
        `- [ ] T-128 After T-127 passes, generate remaining Voice strictly P4 11 -> P3 11 -> P2 12 -> P1 14 with versioned non-overwrite outputs, technical acoustic/hash checks, and separate human listening/casting gates. Current total remains 6/54 technical-only.`
      ],
      [
        `- [ ] T-129 Produce/import the exact 24 BGM files only through a compliant generator or accountable external Music Making workflow; reject synthetic placeholders, silent copies, and unsupported fallback.`,
        `- [ ] T-129 Produce/import the exact 24 BGM files only through a compliant generator or accountable external Music Making workflow. Importer/hardener mutations pass; actual generated and listened files remain 0/24.`
      ],
      [
        `- [ ] T-130 Maximize automated Web/PWA and Toss evidence-only verification, then collect real visual, blind-play, Back/SaveV2, ad callback/blackout, and physical-device evidence without autofill.`,
        `- [ ] T-130 Automated urgency, P1 conditional readback, Toss entry, and 360/390/430 px 96 px ad-rail stress now pass. Real visual, blind-play, Back/SaveV2, ad callback/blackout, Web/PWA, and Toss physical-device evidence remains unfilled.`
      ],
      [
        `- [ ] T-131 Recompute 20-row scores and completion seals after accepted imports; create Part QA bundles, campaign 970 proof, staged/final AIT, and post-bundle QR checks only when each prerequisite becomes true.`,
        `- [ ] T-131 Score and seal authority is adversarially verified and the current Wave 12 stops correctly at four draft seals. Part QA bundles, campaign 970, integrated AIT, and post-bundle QR remain dependency-blocked.`
      ]
    ]
  },
  {
    path: path.join(specRoot, "evidence.md"),
    sha256: "c79b6ab803e44f8521c8ebe0786806164c51a831aea5a42e7fe4a19ab2c1ada4",
    append: evidenceAppend
  },
  {
    path: path.join(specRoot, "handoff.md"),
    sha256: "11b77c0dbd604350590c8bed785831c317e8c008912f0fdab21da97496968d5d",
    append: handoffAppend
  }
];

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function replaceOnce(source, before, after, filePath) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) {
    throw new Error(`replacement_contract_failed:${filePath}`);
  }
  return source.slice(0, first) + after + source.slice(first + before.length);
}

const prepared = specs.map((spec) => {
  const bytes = fs.readFileSync(spec.path);
  const actual = sha256(bytes);
  if (actual !== spec.sha256) {
    throw new Error(`sha256_drift:${spec.path}:expected=${spec.sha256}:actual=${actual}`);
  }
  let output = bytes.toString("utf8");
  for (const [before, after] of spec.replacements ?? []) {
    output = replaceOnce(output, before, after, spec.path);
  }
  if (spec.append) {
    const eol = output.includes("\r\n") ? "\r\n" : "\n";
    const normalized = spec.append.replace(/\n/gu, eol);
    output = `${output.endsWith(eol) ? output : output + eol}${eol}${normalized}${eol}`;
  }
  return { ...spec, output, afterSha256: sha256(Buffer.from(output, "utf8")) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.path, item.output, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.apr029_urgency_toss_sdd_closeout.v1",
  mode: apply ? "apply" : "dry-run",
  documents: prepared.map((item) => ({
    path: path.relative(repoRoot, item.path),
    before_sha256: item.sha256,
    after_sha256: item.afterSha256
  }))
}, null, 2));
