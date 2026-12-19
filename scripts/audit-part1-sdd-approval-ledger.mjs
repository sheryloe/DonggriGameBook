import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const controlRoot = path.resolve(root, "..", "..", "storage", "codex-control");
const specId = "20260529-donggrolgamebook-part1-extraction-quality-v1";
const specRoot = path.join(controlRoot, "specs", specId);
const approvalsPath = path.join(specRoot, "approvals.md");
const tasksPath = path.join(specRoot, "tasks.md");
const implementStartPath = path.join(specRoot, "implement-start.md");
const jsonOut = path.join(root, "docs", "ops", "PART1_SDD_APPROVAL_LEDGER_AUDIT.json");
const mdOut = path.join(root, "docs", "ops", "PART1_SDD_APPROVAL_LEDGER_AUDIT.md");

const now = new Date();
const fallbackApproval = "APR-DGB-PART1-004";
const forbiddenOperations = [
  "Git commit, push, reset, rebase, merge, stash, checkout, restore, clean, or history rewrite",
  "Docker mutation, DB mutation, deployment, secrets edits, destructive delete/prune",
  "Public test GO declaration without human TTS listening and physical mobile evidence",
];

function readField(block, name) {
  const match = block.match(new RegExp(`^- ${name}:\\s*(.+)$`, "m"));
  return match?.[1]?.trim() ?? "";
}

function approvalBlock(markdown, approvalId) {
  const match = markdown.match(new RegExp(`## ${approvalId}\\n([\\s\\S]*?)(?=\\n## |$)`));
  return match?.[1] ?? "";
}

function activeApprovalId(markdown) {
  const ids = [...markdown.matchAll(/^## (APR-DGB-PART1-\d+)\s*$/gmu)].map((match) => match[1]);
  const candidates = ids
    .map((id) => {
      const block = approvalBlock(markdown, id);
      const createdAt = readField(block, "created_at");
      const expiresAt = readField(block, "expires_at");
      const expires = expiresAt ? new Date(expiresAt) : null;
      return {
        id,
        block,
        createdAt,
        expiresAt,
        expires,
        isCurrent:
          /active goal continuation|Continue the active goal|Continue the active `\/goals` objective|Resume the paused `\/goals` objective|all-lenses 950|all_lenses_950|970 evidence strategy|970\+ evidence strategy|all-lenses 970|projected 979|evidence\/assumption strategy|accountable operator identity|accountable reviewer|accountable owner|accountable identity|non-placeholder reviewer|non-placeholder owner|non-placeholder operator|placeholder identity|identity guard|TTS observed playback|TTS playback guard|TTS playback observation|runtime and Chatterbox playback|40 audio controls|BGM semantic scene-fit|scene-fit guard|scene fit rationale|narrative function|semantic BGM|BGM scene fit|evidence console closeout routing|TTS console closeout routing|Mobile\/Toss console closeout routing|direct TTS importer guidance|direct Mobile\/Toss importer guidance|direct-import-routing|BGM downstream closeout routing|BGM doctor closeout routing|BGM launcher closeout routing|BGM run sheet closeout routing|BGM scorecard closeout routing|scorecard BGM closeout|BGM closeout routing consistency|direct BGM importer guidance|missing BGM closeout routing|BGM operator open packet|operator open packet|bgm-operator-open-packet|browser media fallback|static audio binding open packet|BGM audio source binding|BGM audio src binding|broken audio src|BGM console audio binding|audio_binding_contract|release evidence strategy split|release score conflation|strict release readiness|787\/1000.*954\/1000|conservative_total.*release readiness|Mobile CDP server identity|CDP port identity|foreign dev server|wrong Vite server|Part1 server identity|strictPort|BGM row guidance|BGM completion guidance|first incomplete row|per-row missing|missing-field guidance|BGM pre-download guard|BGM download gate|BGM listening download guard|download button stays locked|incomplete BGM export|real evidence current action|current action cockpit|current-action cockpit|single next action|next evidence action|operator fatigue|operator discipline|Mobile\/Toss evidence closeout|Mobile Toss closeout runner|mobile-toss-evidence-closeout|Mobile\/Toss closeout|TTS evidence closeout|TTS closeout runner|tts-evidence-closeout|TTS closeout|BGM evidence closeout|BGM closeout runner|bgm-evidence-closeout|BGM closeout|BGM launcher routing|BGM evidence session routing|BGM session routing guard|launcher-first BGM|BGM evidence session|BGM session launcher|BGM evidence launcher|bgm-evidence-session|score denominator clarity|score max total|target total clarity|target_total=950|score_max_total=1000|score assumption guard|score semantics|release evidence score|proven score|unverified pending score|954\/1000|Mobile\/Toss download candidate|Mobile Toss download candidate|ambiguous Mobile\/Toss download|numbered Mobile\/Toss download|Mobile\/Toss export download guard|Mobile\/Toss overwrite guard|Mobile\/Toss export overwrite|canonical Mobile\/Toss export|default import command bypass|download guard bypass|canonical --input|default import routing|import command routing|TTS download candidate|ambiguous TTS download|numbered TTS download|TTS export download guard|TTS overwrite guard|TTS export overwrite|canonical TTS export|TTS target export exists|BGM overwrite guard|BGM export overwrite|canonical BGM export|replace-existing|target export exists|BGM download candidate|ambiguous BGM download|numbered BGM download|BGM export download guard|scorecard manual action routing|manual action routing|scorecard next-action|stale scorecard action|950 scorecard routing|Mobile\/Toss proof order|mobile proof order|asset binding before import|asset hash before Mobile\/Toss import|BGM technical preflight|BGM MP3 technical|MP3 preflight|technical BGM QC|Mobile\/Toss capture export importer|Mobile Toss capture importer|mobile Toss importer|import mobile Toss capture|downloaded Mobile\/Toss capture|TTS listening export importer|TTS export importer|import TTS listening|downloaded TTS listening|BGM context export importer|BGM export importer|import BGM context|downloaded BGM context|BGM context run sheet|BGM run sheet|BGM context export run sheet|context run sheet|manual evidence kickoff|970 manual kickoff|kickoff pack|real evidence doctor|evidence doctor|after-export diagnosis|BGM chronological listening|BGM chrono listening|BGM listening console|chronological BGM listening|operator BGM export|paused_goal_resumption|manual_go_execution_preparation|Manual GO Kit|Manual GO|manual evidence intake board|Toss in-app feasibility|TTS human-listening export|TTS listening export|TTS listening console|TTS 20-line listening console|TTS comparison export template|TTS export template|asset proof binder|proof sidecar binder|initial WebView audio|initial audio gesture|Tap-to-Start|WebView audio gesture|manual capture overlay|capture challenge overlay|in-game manual capture|capture surface|Mobile\/Toss capture console|mobile Toss capture|mobile capture console|Toss capture console|Mobile\/Toss capture export audit|mobile Toss capture export|capture export audit|operator export audit|Mobile\/Toss capture apply|mobile Toss capture apply|capture apply guard|validated Mobile\/Toss capture export apply/i.test(block) &&
          /non-destructive/i.test(block) &&
          expires &&
          Number.isFinite(expires.getTime()) &&
          expires > now,
      };
    })
    .filter((item) => item.isCurrent)
    .sort((a, b) => {
      const byExpire = b.expires.getTime() - a.expires.getTime();
      if (byExpire !== 0) return byExpire;
      const byCreated = String(b.createdAt).localeCompare(String(a.createdAt));
      if (byCreated !== 0) return byCreated;
      return Number(b.id.split("-").at(-1)) - Number(a.id.split("-").at(-1));
    });

  return candidates[0]?.id ?? "";
}

function expectedTasksForApproval(approvalId, block) {
  if (
    /APR-DGB-PART1-089\b/.test(approvalId) ||
    /accountable operator identity|accountable reviewer|accountable owner|accountable identity|non-placeholder reviewer|non-placeholder owner|non-placeholder operator|placeholder identity|identity guard/i.test(block)
  ) {
    return ["T-083"];
  }
  if (
    /APR-DGB-PART1-088\b/.test(approvalId) ||
    /assumption strategy revalidation|950 assumption revalidation|AGY 5-pass strategy|5-pass assumption review|runway revalidation/i.test(block)
  ) {
    return ["T-082"];
  }
  if (
    /APR-DGB-PART1-087\b/.test(approvalId) ||
    /TTS observed playback|TTS playback guard|TTS playback observation|runtime and Chatterbox playback|40 audio controls/i.test(block)
  ) {
    return ["T-081"];
  }
  if (
    /APR-DGB-PART1-086\b/.test(approvalId) ||
    /BGM semantic scene-fit|scene-fit guard|scene fit rationale|narrative function|semantic BGM|BGM scene fit/i.test(block)
  ) {
    return ["T-080"];
  }
  if (
    /APR-DGB-PART1-085\b/.test(approvalId) ||
    /observed playback|playback seconds|BGM playback guard|fast[- ]fill listening|operator-fatigue|operator fatigue/i.test(block)
  ) {
    return ["T-079"];
  }
  if (
    /APR-DGB-PART1-084\b/.test(approvalId) ||
    /near[- ]duplicate note|similar note|note similarity|similarity guard|regex gaming/i.test(block)
  ) {
    return ["T-078"];
  }
  if (
    /APR-DGB-PART1-083\b/.test(approvalId) ||
    /TTS.*Mobile.*note quality|Mobile.*TTS.*note quality|TTS note quality|Mobile\/Toss note quality|substantive TTS notes|substantive Mobile/i.test(block)
  ) {
    return ["T-077"];
  }
  if (
    /APR-DGB-PART1-082\b/.test(approvalId) ||
    /BGM note quality|substantive BGM notes|duplicate BGM notes|generic BGM note|rubber[- ]stamp BGM/i.test(block)
  ) {
    return ["T-076"];
  }
  if (
    /APR-DGB-PART1-081\b/.test(approvalId) ||
    /BGM draft intake|draft intake denial|draft input|draft-as-export|draft recovery files/i.test(block)
  ) {
    return ["T-075"];
  }
  if (
    /APR-DGB-PART1-080\b/.test(approvalId) ||
    /BGM draft recovery|BGM console draft|draft recovery|Download Draft|Load Draft|draft-only non-proof/i.test(block)
  ) {
    return ["T-074"];
  }
  if (
    /APR-DGB-PART1-079\b/.test(approvalId) ||
    /real evidence session runway|session runway|evidence runway|single-session evidence|operator runway/i.test(block)
  ) {
    return ["T-073"];
  }
  if (
    /APR-DGB-PART1-078\b/.test(approvalId) ||
    /950 assumption closure|assumption closure strategy|assumption-closure|score assumption closure|strict assumption closure/i.test(block)
  ) {
    return ["T-072"];
  }
  if (
    /APR-DGB-PART1-077\b/.test(approvalId) ||
    /evidence console closeout routing|TTS console closeout routing|Mobile\/Toss console closeout routing|direct TTS importer guidance|direct Mobile\/Toss importer guidance|direct-import-routing/i.test(block)
  ) {
    return ["T-071"];
  }
  if (
    /APR-DGB-PART1-076\b/.test(approvalId) ||
    /BGM downstream closeout routing|BGM doctor closeout routing|BGM launcher closeout routing|BGM run sheet closeout routing/i.test(block)
  ) {
    return ["T-070"];
  }
  if (
    /APR-DGB-PART1-075\b/.test(approvalId) ||
    /BGM scorecard closeout routing|scorecard BGM closeout|BGM closeout routing consistency|direct BGM importer guidance|missing BGM closeout routing/i.test(block)
  ) {
    return ["T-069"];
  }
  if (
    /APR-DGB-PART1-074\b/.test(approvalId) ||
    /BGM operator open packet|operator open packet|bgm-operator-open-packet|browser media fallback|static audio binding open packet/i.test(block)
  ) {
    return ["T-068"];
  }
  if (
    /APR-DGB-PART1-073\b/.test(approvalId) ||
    /BGM audio source binding|BGM audio src binding|broken audio src|BGM console audio binding|audio_binding_contract/i.test(block)
  ) {
    return ["T-067"];
  }
  if (
    /APR-DGB-PART1-072\b/.test(approvalId) ||
    /release evidence strategy split|release score conflation|strict release readiness|787\/1000.*954\/1000|conservative_total.*release readiness/i.test(block)
  ) {
    return ["T-066"];
  }
  if (
    /APR-DGB-PART1-071\b/.test(approvalId) ||
    /Mobile CDP server identity|CDP port identity|foreign dev server|wrong Vite server|Part1 server identity|strictPort/i.test(block)
  ) {
    return ["T-065"];
  }
  if (
    /APR-DGB-PART1-070\b/.test(approvalId) ||
    /BGM row guidance|BGM completion guidance|first incomplete row|per-row missing|missing-field guidance/i.test(block)
  ) {
    return ["T-064"];
  }
  if (
    /APR-DGB-PART1-069\b/.test(approvalId) ||
    /BGM pre-download guard|BGM download gate|BGM listening download guard|download button stays locked|incomplete BGM export/i.test(block)
  ) {
    return ["T-063"];
  }
  if (
    /APR-DGB-PART1-068\b/.test(approvalId) ||
    /real evidence current action|current action cockpit|current-action cockpit|single next action|next evidence action|operator fatigue|operator discipline/i.test(block)
  ) {
    return ["T-062"];
  }
  if (
    /APR-DGB-PART1-067\b/.test(approvalId) ||
    /Mobile\/Toss evidence closeout|Mobile Toss closeout runner|mobile-toss-evidence-closeout|Mobile\/Toss closeout/i.test(block)
  ) {
    return ["T-061"];
  }
  if (
    /APR-DGB-PART1-066\b/.test(approvalId) ||
    /TTS evidence closeout|TTS closeout runner|tts-evidence-closeout|TTS closeout/i.test(block)
  ) {
    return ["T-060"];
  }
  if (
    /APR-DGB-PART1-065\b/.test(approvalId) ||
    /BGM evidence closeout|BGM closeout runner|bgm-evidence-closeout|BGM closeout/i.test(block)
  ) {
    return ["T-059"];
  }
  if (
    /APR-DGB-PART1-064\b/.test(approvalId) ||
    /BGM launcher routing|BGM evidence session routing|BGM session routing guard|launcher-first BGM|scorecard.*BGM.*launcher|doctor.*BGM.*launcher/i.test(block)
  ) {
    return ["T-058"];
  }
  if (
    /APR-DGB-PART1-063\b/.test(approvalId) ||
    /BGM evidence session|BGM session launcher|BGM evidence launcher|bgm-evidence-session/i.test(block)
  ) {
    return ["T-057"];
  }
  if (
    /APR-DGB-PART1-062\b/.test(approvalId) ||
    /score denominator clarity|score max total|target total clarity|target_total=950|score_max_total=1000/i.test(block)
  ) {
    return ["T-056"];
  }
  if (
    /APR-DGB-PART1-061\b/.test(approvalId) ||
    /score assumption guard|score semantics|release evidence score|proven score|unverified pending score|954\/1000/i.test(block)
  ) {
    return ["T-055"];
  }
  if (
    /APR-DGB-PART1-060\b/.test(approvalId) ||
    /Mobile\/Toss download candidate|Mobile Toss download candidate|ambiguous Mobile\/Toss download|numbered Mobile\/Toss download|Mobile\/Toss export download guard|Mobile\/Toss overwrite guard|Mobile\/Toss export overwrite|canonical Mobile\/Toss export|Mobile\/Toss[\s\S]*replace-existing|replace-existing[\s\S]*Mobile\/Toss|mobile import command bypass/i.test(block)
  ) {
    return ["T-054"];
  }
  if (
    /APR-DGB-PART1-059\b/.test(approvalId) ||
    /default import command bypass|download guard bypass|canonical --input|default import routing|import command routing/i.test(block)
  ) {
    return ["T-053"];
  }
  if (
    /APR-DGB-PART1-058\b/.test(approvalId) ||
    /TTS download candidate|ambiguous TTS download|numbered TTS download|TTS export download guard|TTS overwrite guard|TTS export overwrite|canonical TTS export|TTS target export exists|TTS[\s\S]*replace-existing|replace-existing[\s\S]*TTS/i.test(block)
  ) {
    return ["T-052"];
  }
  if (/APR-DGB-PART1-057\b/.test(approvalId) || /BGM overwrite guard|BGM export overwrite|canonical BGM export|replace-existing|target export exists/i.test(block)) {
    return ["T-051"];
  }
  if (/APR-DGB-PART1-056\b/.test(approvalId) || /BGM download candidate|ambiguous BGM download|numbered BGM download|BGM export download guard/i.test(block)) {
    return ["T-050"];
  }
  if (/APR-DGB-PART1-055\b/.test(approvalId) || /scorecard manual action routing|manual action routing|scorecard next-action|stale scorecard action|950 scorecard routing/i.test(block)) {
    return ["T-049"];
  }
  if (/APR-DGB-PART1-054\b/.test(approvalId) || /Mobile\/Toss proof order|mobile proof order|asset binding before import|asset hash before Mobile\/Toss import/i.test(block)) {
    return ["T-048"];
  }
  if (/APR-DGB-PART1-053\b/.test(approvalId) || /Mobile\/Toss capture export importer|Mobile Toss capture importer|mobile Toss importer|import mobile Toss capture|downloaded Mobile\/Toss capture/i.test(block)) {
    return ["T-047"];
  }
  if (/APR-DGB-PART1-052\b/.test(approvalId) || /BGM technical preflight|BGM MP3 technical|MP3 preflight|technical BGM QC/i.test(block)) {
    return ["T-046"];
  }
  if (/APR-DGB-PART1-051\b/.test(approvalId) || /TTS listening export importer|TTS export importer|import TTS listening|downloaded TTS listening/i.test(block)) {
    return ["T-045"];
  }
  if (/APR-DGB-PART1-050\b/.test(approvalId) || /BGM context export importer|BGM export importer|import BGM context|downloaded BGM context/i.test(block)) {
    return ["T-044"];
  }
  if (/APR-DGB-PART1-049\b/.test(approvalId) || /BGM context run sheet|BGM run sheet|BGM context export run sheet|context run sheet/i.test(block)) {
    return ["T-043"];
  }
  if (/APR-DGB-PART1-048\b/.test(approvalId) || /real evidence doctor|evidence doctor|after-export diagnosis/i.test(block)) {
    return ["T-042"];
  }
  if (/APR-DGB-PART1-047\b/.test(approvalId) || /manual evidence kickoff|970 manual kickoff|kickoff pack/i.test(block)) {
    return ["T-041"];
  }
  if (/APR-DGB-PART1-046\b/.test(approvalId) || /BGM chronological listening|BGM chrono listening|BGM listening console|chronological BGM listening|operator BGM export/i.test(block)) {
    return ["T-040"];
  }
  if (/APR-DGB-PART1-045\b/.test(approvalId) || /970 evidence strategy|970\+ evidence strategy|all-lenses 970|projected 979|evidence\/assumption strategy/i.test(block)) {
    return ["T-039"];
  }
  if (/APR-DGB-PART1-044\b/.test(approvalId) || /Mobile\/Toss capture apply|mobile Toss capture apply|capture apply guard|validated Mobile\/Toss capture export apply/i.test(block)) {
    return ["T-038"];
  }
  if (/APR-DGB-PART1-043\b/.test(approvalId) || /Mobile\/Toss capture export audit|mobile Toss capture export|capture export audit|operator export audit/i.test(block)) {
    return ["T-037"];
  }
  if (/APR-DGB-PART1-042\b/.test(approvalId) || /Mobile\/Toss capture console|mobile Toss capture|mobile capture console|Toss capture console|operator-entered mobile capture draft/i.test(block)) {
    return ["T-036"];
  }
  if (/APR-DGB-PART1-041\b/.test(approvalId) || /TTS listening console|TTS 20-line listening console|export assistant|browser-only operator export/i.test(block)) {
    return ["T-035"];
  }
  if (/APR-DGB-PART1-040\b/.test(approvalId) || /manual capture overlay|capture challenge overlay|in-game manual capture|capture surface/i.test(block)) {
    return ["T-034"];
  }
  if (/APR-DGB-PART1-039\b/.test(approvalId) || /initial WebView audio|initial audio gesture|Tap-to-Start|WebView audio gesture/i.test(block)) {
    return ["T-033"];
  }
  if (/APR-DGB-PART1-038\b/.test(approvalId) || /TTS comparison export template|TTS export template|operator-entry skeleton|950-14/i.test(block)) {
    return ["T-032"];
  }
  if (/APR-DGB-PART1-037\b/.test(approvalId) || /asset proof binder|proof sidecar binder|950-17/i.test(block)) {
    return ["T-031"];
  }
  if (/APR-DGB-PART1-036\b/.test(approvalId) || /TTS human-listening export|TTS listening export|950-14/i.test(block)) {
    return ["T-030"];
  }
  if (/APR-DGB-PART1-035\b/.test(approvalId) || /Toss in-app feasibility|Toss\/WebView feasibility|Apps in Toss/i.test(block)) {
    return ["T-029"];
  }
  if (/APR-DGB-PART1-034\b/.test(approvalId) || /manual evidence intake board|intake board|operator routing surface/i.test(block)) {
    return ["T-028"];
  }
  if (/APR-DGB-PART1-033\b/.test(approvalId) || /proof-template|proof template|asset proof|sidecar guidance/i.test(block)) {
    return ["T-027"];
  }
  if (/APR-DGB-PART1-032\b/.test(approvalId) || /challenge asset|asset binding|proof sidecar|asset transcript|operator_visual_ack/i.test(block)) {
    return ["T-026"];
  }
  if (/APR-DGB-PART1-031\b/.test(approvalId) || /manual session challenge|session nonce|challenge nonce|visible capture/i.test(block)) {
    return ["T-025"];
  }
  if (/APR-DGB-PART1-030\b/.test(approvalId) || /manual evidence substance|rubber[- ]stamp|rubber stamped|shallow evidence|first_three_minute_completed_at/i.test(block)) {
    return ["T-024"];
  }
  if (/APR-DGB-PART1-029\b/.test(approvalId) || /manual evidence intake|intake status|filled evidence intake|수동 증거 intake/i.test(block)) {
    return ["T-023"];
  }
  if (/APR-DGB-PART1-028\b/.test(approvalId) || /korean audit self-contamination|mojibake sentinel|Korean ops audit|한국어 감사/i.test(block)) {
    return ["T-022"];
  }
  if (/APR-DGB-PART1-027\b/.test(approvalId) || /manual filled template|filled template korean|template guide|입력 템플릿/i.test(block)) {
    return ["T-021"];
  }
  if (/APR-DGB-PART1-026\b/.test(approvalId) || /10-step|10단계|manual session runbook|runbook/i.test(block)) {
    return ["T-020"];
  }
  if (/APR-DGB-PART1-025\b/.test(approvalId) || /manual evidence field|field checklist|field-level/i.test(block)) {
    return ["T-019"];
  }
  if (/APR-DGB-PART1-024\b/.test(approvalId) || /manual evidence doctor|doctor intake|intake chaining/i.test(block)) {
    return ["T-018"];
  }
  if (/APR-DGB-PART1-023\b/.test(approvalId) || /Manual GO Kit freshness|GO Kit freshness|operator launch/i.test(block)) {
    return ["T-017"];
  }
  if (/APR-DGB-PART1-022\b/.test(approvalId) || /TTS comparison freshness|comparison packet freshness|tts comparison/i.test(block)) {
    return ["T-016"];
  }
  if (/APR-DGB-PART1-021\b/.test(approvalId) || /manual execution preflight|execution preflight|preflight/i.test(block)) {
    return ["T-015"];
  }
  if (/APR-DGB-PART1-020\b/.test(approvalId) || /manual filled template|filled evidence template|template freshness|manual evidence packet/i.test(block)) {
    return ["T-014"];
  }
  if (/APR-DGB-PART1-019\b/.test(approvalId) || /manual session packet|950 manual session|session packet/i.test(block)) {
    return ["T-013"];
  }
  if (/APR-DGB-PART1-018\b/.test(approvalId) || /manual closeout|closeout board|950 closeout|Toss\/WebView/i.test(block)) {
    return ["T-012"];
  }
  if (/APR-DGB-PART1-017\b/.test(approvalId) || /20-item|Twenty-Item|scorecard|1000점|48\/50/i.test(block)) {
    return ["T-011"];
  }
  if (/APR-DGB-PART1-016\b/.test(approvalId) || /wave b|wave_b|audio mixer|evidence clarity/i.test(block)) {
    return ["T-010"];
  }
  if (/APR-DGB-PART1-015\b/.test(approvalId) || /wave c\/d|wave_cd|narrative formula/i.test(block)) {
    return ["T-009"];
  }
  if (/APR-DGB-PART1-014\b/.test(approvalId) || /wave a|wave_a|mobile\/Toss lifecycle/i.test(block)) {
    return ["T-008"];
  }
  return ["T-006", "T-007"];
}

function markdownTable(items) {
  return [
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...items.map((item) => `| ${item.id} | ${item.status} | ${String(item.evidence).replaceAll("|", "/")} |`),
  ].join("\n");
}

const [approvals, tasks, implementStart] = await Promise.all([
  readFile(approvalsPath, "utf8"),
  readFile(tasksPath, "utf8"),
  readFile(implementStartPath, "utf8"),
]);

const requiredApproval = activeApprovalId(approvals) || fallbackApproval;
const block = approvalBlock(approvals, requiredApproval);
const expiresAt = readField(block, "expires_at");
const expires = expiresAt ? new Date(expiresAt) : null;
const decision = readField(block, "policy_decision");
const postflight = readField(block, "postflight_result");
const requiredTasks = expectedTasksForApproval(requiredApproval, block);

const taskChecks = requiredTasks.map((task) => ({
  id: `SDD-TASK-${task.replace("T-", "")}`,
  status: new RegExp(`## ${task}[\\s\\S]*${requiredApproval}`).test(tasks) ? "pass" : "fail",
  evidence: `${task} references ${requiredApproval}`,
}));

const checks = [
  {
    id: "SDD-APPROVAL-001",
    status: block ? "pass" : "fail",
    evidence: `${requiredApproval} present=${Boolean(block)}`,
  },
  {
    id: "SDD-APPROVAL-002",
    status: expires && Number.isFinite(expires.getTime()) && expires > now ? "pass" : "fail",
    evidence: `expires_at=${expiresAt || "missing"}, now=${now.toISOString()}`,
  },
  {
    id: "SDD-APPROVAL-003",
    status:
      /non-destructive/i.test(block) &&
      (/destructive operations remain blocked/i.test(block) || /destructive operations[\s\S]*remain blocked/i.test(block))
        ? "pass"
        : "fail",
    evidence: "continuation approval is non-destructive and keeps dangerous operations blocked",
  },
  {
    id: "SDD-APPROVAL-004",
    status: /approved for listed non-destructive scope only/i.test(decision) ? "pass" : "fail",
    evidence: `policy_decision=${decision || "missing"}`,
  },
  {
    id: "SDD-APPROVAL-005",
    status:
      postflight === "pending." ||
      /^(completed|implemented|verified)\b/i.test(postflight) ||
      /^Wave [A-Z](?:\/[A-Z])?\b/.test(postflight) ||
      /^T-\d+\b/i.test(postflight)
        ? "pass"
        : "fail",
    evidence: `postflight_result=${postflight || "missing"}`,
  },
  ...taskChecks,
  {
    id: "SDD-IMPLEMENT-001",
    status: requiredTasks.every((task) => implementStart.includes(task)) && implementStart.includes(requiredApproval) ? "pass" : "fail",
    evidence: `implement-start includes ${requiredTasks.join(", ")} and ${requiredApproval}`,
  },
  {
    id: "SDD-FORBIDDEN-001",
    status: forbiddenOperations.every((line) => approvals.includes(line)) ? "pass" : "fail",
    evidence: "explicitly-not-approved forbidden operations remain present",
  },
];

const failed = checks.filter((check) => check.status !== "pass");
const report = {
  schema: "donggrol.part1.sdd_approval_ledger_audit.v1",
  generated_at: now.toISOString(),
  pass: failed.length === 0,
  spec_id: specId,
  required_approval: requiredApproval,
  checks,
  failed: failed.length,
  public_go_allowed: false,
  note: "이 감사는 continuing /goals 작업의 SDD 승인 ledger와 구현 시작 기록이 최신인지 확인한다. Public GO 자체를 증명하지 않는다.",
};

const md = [
  "# Part 1 SDD Approval Ledger Audit",
  "",
  `- 생성 시각: ${report.generated_at}`,
  `- 통과: ${report.pass}`,
  `- spec: ${report.spec_id}`,
  `- required approval: ${report.required_approval}`,
  `- 실패: ${report.failed}`,
  `- Public GO 허용: ${report.public_go_allowed}`,
  "",
  "## Checks",
  "",
  markdownTable(checks),
  "",
  "## 판정",
  "",
  report.pass
    ? "- active /goals continuation approval, T-006/T-007 task records, implement-start record, and forbidden operation boundaries are aligned."
    : "- SDD approval ledger or implement-start record has gaps.",
  "",
].join("\n");

await mkdir(path.dirname(jsonOut), { recursive: true });
await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOut, md, "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: failed.length,
      required_approval: requiredApproval,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
