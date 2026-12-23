#!/usr/bin/env bash
# Runs one codex task prompt from this folder against the repo and saves its final report next to it.
#   bash tools/local-tts-orchestrator/v2/codex-tasks/run-codex-task.sh 01-voice-runtime
# Note (2026-10-03): on this PC `codex exec -s workspace-write` cannot start any shell command
# ("setup refresh had errors"), so this uses danger-full-access; the prompt itself forbids git/state changes outside its files.
set -u
cd "$(dirname "$0")/../../../.."
T="tools/local-tts-orchestrator/v2/codex-tasks"
codex exec -s danger-full-access -C "$(pwd)" -o "$T/$1.report.md" - < "$T/$1.md" > "$T/$1.log" 2>&1
echo "exit=$? report: $T/$1.report.md"
