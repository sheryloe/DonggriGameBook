import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

import {
  TOSS_BLOCKING_OVERLAY_SELECTOR,
  decideTossPartBackAction
} from "./tossPartBackGuard.ts";

const root = resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const partPage = await readFile(resolve(root, "apps/toss/src/TossPartPage.tsx"), "utf8");
const lifecycle = await readFile(resolve(root, "apps/toss/src/tossLifecycle.ts"), "utf8");

test("native Back closes the exit confirmation before any navigation", () => {
  assert.equal(decideTossPartBackAction({ exitConfirmOpen: true, blockingOverlayOpen: true, runtimeMounted: true }), "dismiss_exit_confirm");
});

test("runtime overlays have priority over the Part exit confirmation", () => {
  assert.equal(decideTossPartBackAction({ exitConfirmOpen: false, blockingOverlayOpen: true, runtimeMounted: true }), "request_overlay_close");
  assert.match(TOSS_BLOCKING_OVERLAY_SELECTOR, /aria-modal/u);
});

test("an active Part run requires explicit exit confirmation", () => {
  assert.equal(decideTossPartBackAction({ exitConfirmOpen: false, blockingOverlayOpen: false, runtimeMounted: true }), "show_exit_confirm");
  assert.match(partPage, /data-toss-part-exit-confirm/u);
  assert.match(partPage, /flushCampaignSaveV2\("manual_back", partId\)/u);
});

test("confirmed exit flushes SaveV2 and lifecycle diagnostics include successes", () => {
  assert.match(lifecycle, /"manual_back"/u);
  assert.doesNotMatch(lifecycle, /if \(saveSync === "failed"\)/u);
  assert.match(lifecycle, /dispatchEvent/u);
});
