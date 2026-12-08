import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const installRoot = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox";
const installParent = path.dirname(installRoot);
const upstream = "https://github.com/jamiepine/voicebox.git";
const requestedRelease = "v0.5.0";
const confirmation = "INSTALL_VOICEBOX_V0_5_0_AT_F_TOOL_ROOT";

function commandExists(command) {
  const result = spawnSync("where.exe", [command], {
    encoding: "utf8",
    windowsHide: true
  });
  return result.status === 0;
}

function gitValue(args) {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    windowsHide: true
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

function doctor() {
  const installExists = fs.existsSync(installRoot);
  const installedRelease = installExists
    ? gitValue(["-C", installRoot, "describe", "--tags", "--always"])
    : null;
  const state = {
    schema: "donggrol.voicebox_setup_doctor.v1",
    install_root: installRoot,
    install_parent: installParent,
    upstream,
    requested_release: requestedRelease,
    installed_release: installedRelease,
    git_available: commandExists("git"),
    node_available: commandExists("node"),
    bun_available: commandExists("bun"),
    just_available: commandExists("just"),
    python_available: commandExists("python"),
    rust_available: commandExists("rustc"),
    install_parent_exists: fs.existsSync(installParent),
    install_exists: installExists,
    package_json_exists: installExists && fs.existsSync(path.join(installRoot, "package.json")),
    git_toplevel: installExists ? gitValue(["-C", installRoot, "rev-parse", "--show-toplevel"]) : null,
    git_head: installExists ? gitValue(["-C", installRoot, "rev-parse", "HEAD"]) : null,
    apply_requires_exact_confirmation: confirmation,
    source_checkout_ready: installExists
      && installedRelease === requestedRelease
      && fs.existsSync(path.join(installRoot, "package.json")),
    dependencies_installed: installExists && fs.existsSync(path.join(installRoot, "node_modules")),
    model_cache_ready: false,
    generation_performed: false
  };
  console.log(JSON.stringify(state, null, 2));
  return state;
}

if (process.argv.includes("--doctor") || process.argv.length === 2) {
  const state = doctor();
  process.exit(state.git_available && state.node_available ? 0 : 1);
}

if (process.argv.includes("--print-plan")) {
  console.log(JSON.stringify({
    action: "clone_only",
    command: [
      "git",
      "clone",
      "--depth",
      "1",
      "--branch",
      requestedRelease,
      upstream,
      installRoot
    ],
    notes: [
      "The command never deletes or overwrites an existing install root.",
      "Dependency installation and model downloads are intentionally separate post-clone steps.",
      "No repository audio, reference recording, approval flag, secret, or release state is changed."
    ]
  }, null, 2));
  process.exit(0);
}

if (process.argv.includes("--apply")) {
  const confirmArgument = process.argv.find((argument) => argument.startsWith("--confirm="));
  if (confirmArgument !== `--confirm=${confirmation}`) {
    console.error(`Refusing apply. Required: --confirm=${confirmation}`);
    process.exit(2);
  }
  if (!commandExists("git")) {
    console.error("Refusing apply: git is unavailable.");
    process.exit(1);
  }
  if (!fs.existsSync(installParent)) {
    console.error(`Refusing apply: approved parent does not exist: ${installParent}`);
    process.exit(1);
  }
  if (fs.existsSync(installRoot)) {
    console.error(`Refusing apply: install root already exists: ${installRoot}`);
    process.exit(1);
  }

  const result = spawnSync("git", [
    "clone",
    "--depth",
    "1",
    "--branch",
    requestedRelease,
    upstream,
    installRoot
  ], {
    encoding: "utf8",
    stdio: "inherit",
    windowsHide: false
  });
  if (result.status !== 0) {
    console.error(`Voicebox clone failed with exit ${result.status}.`);
    process.exit(result.status ?? 1);
  }
  const state = doctor();
  process.exit(state.install_exists && state.package_json_exists ? 0 : 1);
}

console.error("Usage: node scripts/setup-wave11-voicebox.mjs [--doctor|--print-plan|--apply --confirm=INSTALL_VOICEBOX_V0_5_0_AT_F_TOOL_ROOT]");
process.exit(2);
