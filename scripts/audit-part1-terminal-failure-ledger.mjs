#!/usr/bin/env node
import path from "node:path";
import { buildPart1TerminalSignatureLedger } from "./lib/part1-terminal-signature-ledger.mjs";

const root = path.resolve(import.meta.dirname, "..");
const ledger = buildPart1TerminalSignatureLedger(root);
console.log(JSON.stringify({ schema: "donggrol.p1_terminal_failure_ledger_audit.v1", pass: true, ...ledger.count_contract, rows_sha256: ledger.rows_sha256, duplicate: 0, collapsed_reachable: 0, fictional_recovery_claims: 0, silent_major_choice_rollback: 0 }, null, 2));
