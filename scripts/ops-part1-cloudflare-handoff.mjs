import { createHash } from "node:crypto";
import { cp, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describeP1RuntimeAssetClosure } from "../apps/toss/toss-build-contract.mjs";

const workspaceRoot = process.cwd();
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-cloudflare-handoff");
const now = new Date();
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
const attemptId = now.toISOString().replace(/[-:.]/gu, "").replace("Z", "Z");
const reportRoot = path.resolve(workspaceRoot, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook", day, "p1-cloudflare-staging-handoff");
const backupRoot = path.resolve("E:/DonggriPlatform_Asset/backups/DonggrolGameBook", day, "p1-cloudflare-handoff", attemptId);
const closure = await describeP1RuntimeAssetClosure(workspaceRoot);
const closureDigest = createHash("sha256").update(JSON.stringify(closure.rows)).digest("hex");
const objectPrefix = `p1/${closureDigest.slice(0, 16)}`;
const uploadManifest = {
  schema: "donggrol.p1_cloudflare_upload_manifest.v1",
  generated_at: now.toISOString(),
  deploy_status: "not_uploaded",
  bucket_default: "donggrolgamebook-p1-media",
  object_prefix: objectPrefix,
  closure_sha256: closureDigest,
  files: closure.files,
  bytes: closure.bytes,
  rows: closure.rows.map((row) => ({
    source_path: `public${row.path}`,
    object_key: `${objectPrefix}${row.path}`,
    bytes: row.bytes,
    sha256: row.sha256,
  })),
};
const summary = {
  mode: apply ? "apply" : "plan",
  confirmation: confirmed,
  report_root: reportRoot,
  backup_root: backupRoot,
  bucket_default: uploadManifest.bucket_default,
  object_prefix: objectPrefix,
  files: closure.files,
  bytes: closure.bytes,
  closure_sha256: closureDigest,
  mutations: apply ? [reportRoot] : [],
  excluded: ["Cloudflare account changes", "R2 bucket creation", "upload", "custom domain", "deploy"],
};

console.log(JSON.stringify(summary, null, 2));
if (!apply) process.exit(0);
if (!confirmed) throw new Error("missing_confirmation:--confirm-part1-cloudflare-handoff");

await mkdir(backupRoot, { recursive: true });
try {
  await cp(reportRoot, path.join(backupRoot, "previous-report"), { recursive: true, errorOnExist: true });
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}
await mkdir(reportRoot, { recursive: true });
await writeFile(path.join(reportRoot, "upload-manifest.json"), `${JSON.stringify(uploadManifest, null, 2)}\n`, "utf8");
await writeFile(path.join(reportRoot, "handoff.ko.md"), `# P1 Cloudflare staging 인계\n\n- 상태: 로컬 계획 완료 / 업로드 안 함\n- 기본 bucket: \`${uploadManifest.bucket_default}\`\n- immutable prefix: \`${objectPrefix}\`\n- closure: ${closure.files} files / ${closure.bytes} bytes / SHA-256 \`${closureDigest}\`\n- 개발 검증: \`r2.dev\`만 사용하고 운영 완료로 표시하지 않는다.\n- 운영: 사용자 도메인의 R2 Custom Domain, GET/HEAD CORS, Cache Everything, Smart Tiered Cache를 별도 승인 후 구성한다.\n- CORS origin: 실제 Web/Toss origin과 localhost를 Cloudflare 작업에서 exact 값으로 동결한다.\n- 금지/미실행: 계정 변경, bucket 생성, 업로드, 도메인 연결, deploy.\n\n## 다음 승인 경계\n\n1. 사용자 도메인 및 Web/Toss exact origin 확정\n2. 새 Cloudflare 계정에서 staging bucket 생성 승인\n3. 이 manifest exact object set 업로드 승인\n4. staging 검증 후 운영 Custom Domain/deploy 별도 승인\n`, "utf8");
await writeFile(path.join(backupRoot, "attempt.json"), `${JSON.stringify({ ...summary, completed_at: new Date().toISOString() }, null, 2)}\n`, "utf8");
