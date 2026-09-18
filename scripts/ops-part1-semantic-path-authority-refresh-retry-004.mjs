#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
const result=spawnSync(process.execPath,[path.join(root,"scripts","ops-part1-semantic-path-authority-refresh.mjs"),"--retry-004-choice-label-specificity",...process.argv.slice(2)],{cwd:root,encoding:"utf8",stdio:"inherit"});
if(result.error)throw result.error;
process.exitCode=result.status??1;
