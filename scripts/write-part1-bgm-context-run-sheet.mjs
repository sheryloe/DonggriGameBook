import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");

const bgmSystemPath = "docs/ops/PART1_BGM_SYSTEM_AUDIT.json";
const technicalPreflightPath = "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json";
const consolePath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json";
const consoleHtmlPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html";
const consoleAuditPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json";
const doctorPath = "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json";
const exportPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json";

const jsonPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.json";
const htmlPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html";
const mdPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.md";

const requiredFields = [
  { field: "mood_fit_score", rule: "0-100 number after listening in slot context" },
  { field: "loop_tolerance_score", rule: "0-100 number after replay/loop check" },
  { field: "tts_masking_risk", rule: "low, medium, or high" },
  { field: "mobile_start_check", rule: "pass, review, or fail" },
  { field: "decision", rule: "keep, adjust_mix, replace, or defer_to_mobile" },
  { field: "notes", rule: "concrete note, at least 8 trimmed characters" },
];

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function rowFromTrack(track, technicalPreflight) {
  const technical = (technicalPreflight.tracks ?? []).find((item) => Number(item.slot ?? 0) === Number(track.slot ?? 0)) ?? {};
  return {
    slot: Number(track.slot ?? 0),
    title: String(track.title ?? ""),
    source: String(track.source ?? ""),
    file: String(track.file ?? ""),
    sha256: String(track.actual_sha256 ?? track.sha256 ?? ""),
    bytes: Number(track.bytes ?? 0),
    technical_preflight: {
      duration_seconds: technical.duration_seconds ?? null,
      frame_count: technical.frame_count ?? null,
      sample_rates_hz: technical.sample_rates_hz ?? [],
      average_bitrate_kbps: technical.average_bitrate_kbps ?? null,
      sync_coverage: technical.sync_coverage ?? null,
      pass: technical.mp3_technical_pass === true,
    },
    required_fields: requiredFields.map((item) => ({ ...item })),
    completion_check: [
      "Play the track from the chronological BGM console.",
      "Enter both numeric scores from actual listening, not default values.",
      "Choose masking/mobile/decision enums after the track has played.",
      "Write a concrete note that mentions what you heard.",
    ],
  };
}

function buildRunSheet({ bgmSystem, technicalPreflight, consoleData, consoleAudit, doctor }) {
  const tracks = [...(bgmSystem.tracks ?? [])]
    .sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0))
    .map((track) => rowFromTrack(track, technicalPreflight));
  const doctorNext = doctor.next_unblocked_action?.id ?? "";
  const bgmExportReady = consoleAudit.export_ready_context_only === true;
  const technicalReady = technicalPreflight.pass === true && technicalPreflight.ready_for_operator_bgm_listening === true;
  const status = bgmExportReady
    ? "bgm_context_export_ready_next_tts"
    : technicalReady
      ? "ready_for_operator_bgm_context_export"
      : "waiting_for_bgm_technical_preflight";
  return {
    schema: "donggrol.part1.bgm_context_run_sheet.v1",
    generated_at: new Date().toISOString(),
    status,
    source_bgm_system_audit: bgmSystemPath,
    source_bgm_system_generated_at: bgmSystem.generated_at ?? "",
    source_bgm_technical_preflight: technicalPreflightPath,
    source_bgm_technical_preflight_generated_at: technicalPreflight.generated_at ?? "",
    source_bgm_technical_preflight_status: technicalPreflight.status ?? "",
    source_bgm_technical_preflight_ready: technicalReady,
    source_bgm_console: consolePath,
    source_bgm_console_generated_at: consoleData.generated_at ?? "",
    source_bgm_console_audit: consoleAuditPath,
    source_bgm_console_audit_generated_at: consoleAudit.generated_at ?? "",
    source_doctor: doctorPath,
    source_doctor_generated_at: doctor.generated_at ?? "",
    source_doctor_next_action: doctorNext,
    score_math: {
      current_total: doctor.score_math?.current_total ?? 954,
      projected_total_at_manual_floor: doctor.score_math?.projected_total_at_manual_floor ?? 979,
      items_floor_proven: doctor.score_math?.items_floor_proven ?? 16,
      remaining_manual_lanes: ["950-05", "950-14", "950-17", "950-20"],
    },
    track_count: tracks.length,
    tracks,
    operator_paths: {
      run_sheet_html: htmlPath,
      bgm_technical_preflight_json: technicalPreflightPath,
      bgm_console_html: consoleHtmlPath,
      target_export_json: exportPath,
      console_audit_json: consoleAuditPath,
      doctor_json: doctorPath,
    },
    step_order: [
      {
        step: 1,
        title: "Open the BGM run sheet",
        artifact: htmlPath,
        done_when: "Operator understands the 8-track chronological checklist.",
      },
      {
        step: 2,
        title: "Run the BGM technical preflight",
        command: "npm run qa:part1:bgm-technical-preflight",
        done_when: "All 8 MP3 files pass sha256, frame, duration, sample-rate, bitrate, and sync-coverage checks.",
      },
      {
        step: 3,
        title: "Open the BGM listening console",
        artifact: consoleHtmlPath,
        done_when: "All 8 tracks are played in slot order.",
      },
      {
        step: 4,
        title: "Export BGM context JSON",
        artifact: exportPath,
        done_when: "Reviewer/exported_at, 8 rows, scores, enums, decisions, and notes are filled from real listening and downloaded from the browser.",
      },
      {
        step: 5,
        title: "Close out downloaded BGM context",
        command: "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
        done_when: "Closeout runner validates the operator-created JSON, checks default download candidates, imports it, audits it, and reruns the doctor.",
      },
      {
        step: 6,
        title: "Audit BGM closeout runner",
        command: "npm run qa:part1:bgm-evidence-closeout",
        done_when: "BGM closeout contract proves this is context-only and cannot open Public/App/Release GO.",
      },
      {
        step: 7,
        title: "Validate BGM context",
        command: "npm run qa:part1:bgm-listening-console",
        done_when: "Audit reports export_ready_context_only=true.",
      },
      {
        step: 8,
        title: "Rerun the evidence doctor",
        command: "npm run ops:part1:970-real-evidence-doctor",
        done_when: "Next action advances to create_tts_human_export.",
      },
    ],
    pre_listening_commands: [
      "npm run qa:part1:bgm-technical-preflight",
    ],
    after_export_commands: [
      "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
      "npm run qa:part1:bgm-evidence-closeout",
      "npm run qa:part1:bgm-listening-console",
      "npm run ops:part1:970-real-evidence-doctor",
    ],
    after_success_expected_next_action: "create_tts_human_export",
    done_definition: {
      export_schema: "donggrol.part1.bgm_chrono_listening_export.v1",
      row_count: 8,
      reviewer_required: true,
      exported_at_required: true,
      no_pending_rows: true,
      notes_min_trimmed_chars: 8,
      public_go_allowed: false,
      manual_score_autofill_allowed: false,
      substitutes_tts_or_mobile_proof: false,
    },
    proof_policy: {
      context_only: true,
      proof_generated: false,
      use_as_public_go: false,
      use_as_app_go: false,
      use_as_release_go: false,
      manual_score_autofill_allowed: false,
      substitutes_tts_or_mobile_proof: false,
      notes: [
        "This run sheet does not create the BGM export.",
        "The technical preflight only confirms file integrity and MP3 structure before listening.",
        "The default closeout command intentionally omits --input so duplicate browser downloads are inspected before import.",
        "Use --input on the closeout runner only after intentionally selecting an exact numbered browser download.",
        "BGM context can catch mood and masking risk before TTS review.",
        "BGM context does not lift 950-14, 950-17, or 950-20 by itself.",
        "The score remains waiting until real TTS, mobile, import, post-manual review, and final closure evidence pass.",
      ],
    },
    artifacts: {
      json: jsonPath,
      html: htmlPath,
      markdown: mdPath,
    },
  };
}

function renderHtml(runSheet) {
  const trackRows = runSheet.tracks
    .map(
      (track) => [
        `<tr>`,
        `<td class="index">${track.slot}</td>`,
        `<td><strong>${escapeHtml(track.title)}</strong><span>${escapeHtml(track.source)}</span></td>`,
        `<td><code>${escapeHtml(track.file)}</code><small>${escapeHtml(track.sha256.slice(0, 16))} / ${track.bytes} bytes</small><small>${escapeHtml(track.technical_preflight.duration_seconds ?? "n/a")}s / ${escapeHtml(track.technical_preflight.average_bitrate_kbps ?? "n/a")}kbps / sync ${escapeHtml(track.technical_preflight.sync_coverage ?? "n/a")}</small></td>`,
        `<td>${track.required_fields.map((item) => `<span><code>${escapeHtml(item.field)}</code> ${escapeHtml(item.rule)}</span>`).join("")}</td>`,
        `</tr>`,
      ].join(""),
    )
    .join("\n");

  const steps = runSheet.step_order
    .map((item) => {
      const action = item.command
        ? `<code>${escapeHtml(item.command)}</code>`
        : item.artifact
          ? `<a href="${escapeAttribute(path.basename(item.artifact))}">${escapeHtml(item.artifact)}</a>`
          : "";
      return `<li><strong>${item.step}. ${escapeHtml(item.title)}</strong><span>${action}</span><small>${escapeHtml(item.done_when)}</small></li>`;
    })
    .join("\n");

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>Part 1 BGM Context Run Sheet</title>",
    "<style>",
    ":root{color-scheme:dark;--bg:#101216;--panel:#181c22;--line:#303743;--text:#f3f5f7;--muted:#a8b0bd;--accent:#7cc7ff;--warn:#f1c86b}",
    "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.45}",
    "header{padding:18px 22px;border-bottom:1px solid var(--line);background:#11161c}main{padding:18px 22px 32px}",
    "h1{margin:0 0 8px;font-size:23px;letter-spacing:0}h2{font-size:16px;margin:24px 0 10px}.warn{color:var(--warn)}p{margin:0;color:var(--muted)}",
    ".meta,.commands{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.pill{border:1px solid var(--line);border-radius:6px;padding:6px 8px;background:var(--panel);color:var(--muted)}",
    "a{color:var(--accent)}code{font-family:Consolas,monospace;color:#d8ecff}small,td span{display:block;color:var(--muted);margin-top:4px}",
    "ol{display:grid;gap:8px;padding-left:22px}li span,li small{display:block;margin-top:3px}",
    "table{width:100%;border-collapse:collapse;table-layout:fixed;background:var(--panel);border:1px solid var(--line)}th,td{border-bottom:1px solid var(--line);padding:10px;vertical-align:top}th{text-align:left;color:var(--muted);font-size:12px}.index{width:44px;color:var(--muted)}",
    "@media(max-width:860px){table,thead,tbody,tr,th,td{display:block}thead{display:none}tr{border-bottom:2px solid var(--line)}}",
    "</style>",
    "</head>",
    "<body>",
    "<header>",
    "<h1>Part 1 BGM Context Run Sheet</h1>",
    '<p class="warn">Context only. This page is not listening proof, does not write files, and cannot open Public GO/app GO/release GO.</p>',
    '<div class="meta">',
    `<span class="pill">status ${escapeHtml(runSheet.status)}</span>`,
    `<span class="pill">score ${escapeHtml(runSheet.score_math.current_total)}/1000</span>`,
    `<span class="pill">tracks ${runSheet.track_count}</span>`,
    `<span class="pill">technical ${escapeHtml(runSheet.source_bgm_technical_preflight_status || "missing")}</span>`,
    `<span class="pill">target ${escapeHtml(runSheet.operator_paths.target_export_json)}</span>`,
    "</div>",
    "</header>",
    "<main>",
    "<h2>Run Order</h2>",
    `<ol>${steps}</ol>`,
    "<h2>Track Checklist</h2>",
    "<table>",
    "<thead><tr><th>#</th><th>Track</th><th>Asset</th><th>Required fields</th></tr></thead>",
    `<tbody>${trackRows}</tbody>`,
    "</table>",
    "<h2>Validation Commands</h2>",
    '<div class="commands">',
    ...runSheet.after_export_commands.map((command) => `<span class="pill"><code>${escapeHtml(command)}</code></span>`),
    "</div>",
    "</main>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

function renderMarkdown(runSheet) {
  return [
    "# Part 1 BGM Context Run Sheet",
    "",
    `- generated_at: ${runSheet.generated_at}`,
    `- status: ${runSheet.status}`,
    `- current_total: ${runSheet.score_math.current_total}/1000`,
    `- projected_total_at_manual_floor: ${runSheet.score_math.projected_total_at_manual_floor}/1000`,
    `- items_floor_proven: ${runSheet.score_math.items_floor_proven}/20`,
    `- bgm_technical_preflight: \`${runSheet.operator_paths.bgm_technical_preflight_json}\``,
    `- bgm_technical_preflight_status: ${runSheet.source_bgm_technical_preflight_status}`,
    `- bgm_console_html: \`${runSheet.operator_paths.bgm_console_html}\``,
    `- target_export_json: \`${runSheet.operator_paths.target_export_json}\``,
    `- public_go_allowed: ${runSheet.proof_policy.use_as_public_go}`,
    `- manual_score_autofill_allowed: ${runSheet.proof_policy.manual_score_autofill_allowed}`,
    `- substitutes_tts_or_mobile_proof: ${runSheet.proof_policy.substitutes_tts_or_mobile_proof}`,
    "",
    "## Step Order",
    "",
    ...runSheet.step_order.map((item) => {
      const action = item.command ? `\`${item.command}\`` : item.artifact ? `\`${item.artifact}\`` : "";
      return `${item.step}. ${item.title}: ${action} - ${item.done_when}`;
    }),
    "",
    "## Tracks",
    "",
    "| slot | title | source | asset | technical | required_fields |",
    "| ---: | --- | --- | --- | --- | --- |",
    ...runSheet.tracks.map(
      (track) =>
        `| ${track.slot} | ${normalize(track.title)} | ${normalize(track.source)} | \`${normalize(track.file)}\` | ${track.technical_preflight.duration_seconds ?? "n/a"}s, ${track.technical_preflight.average_bitrate_kbps ?? "n/a"}kbps, sync ${track.technical_preflight.sync_coverage ?? "n/a"} | ${track.required_fields.map((item) => item.field).join(", ")} |`,
    ),
    "",
    "## No-Fabrication Policy",
    "",
    ...runSheet.proof_policy.notes.map((note) => `- ${note}`),
    "",
  ].join("\n");
}

const [bgmSystem, technicalPreflight, consoleData, consoleAudit, doctor] = await Promise.all([
  readJson(bgmSystemPath, {}),
  readJson(technicalPreflightPath, {}),
  readJson(consolePath, {}),
  readJson(consoleAuditPath, {}),
  readJson(doctorPath, {}),
]);

const runSheet = buildRunSheet({ bgmSystem, technicalPreflight, consoleData, consoleAudit, doctor });

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(root, jsonPath), `${JSON.stringify(runSheet, null, 2)}\n`, "utf8");
await writeFile(path.join(root, htmlPath), renderHtml(runSheet), "utf8");
await writeFile(path.join(root, mdPath), renderMarkdown(runSheet), "utf8");

console.log(
  JSON.stringify(
    {
      schema: runSheet.schema,
      generated_at: runSheet.generated_at,
      status: runSheet.status,
      tracks: runSheet.track_count,
      technical_preflight_status: runSheet.source_bgm_technical_preflight_status,
      current_total: runSheet.score_math.current_total,
      target_export_json: runSheet.operator_paths.target_export_json,
      public_go_allowed: runSheet.proof_policy.use_as_public_go,
      substitutes_tts_or_mobile_proof: runSheet.proof_policy.substitutes_tts_or_mobile_proof,
      json: jsonPath,
      html: htmlPath,
      markdown: mdPath,
    },
    null,
    2,
  ),
);
