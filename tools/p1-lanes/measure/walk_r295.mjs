// r295: shared by the sound, network and save probes. Puts a save in, opens it from the title, and presses the one thing that moves the game on.
import fs from "node:fs";
export const SAVE_KEY = "donggri-part1-survival-save-v1", HAND_KEY = "donggri-part1-battle-hand-v1";
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const screenOf = (page) => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null).catch(() => null);
export const stateOf = (page) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) ?? "null")?.state ?? null; } catch { return "unreadable"; } }, SAVE_KEY).catch(() => null);
export const readSave = (file) => { const hand = file.replace(".save.json", ".hand.json"); return { [SAVE_KEY]: fs.readFileSync(file, "utf8"), ...(hand !== file && fs.existsSync(hand) ? { [HAND_KEY]: fs.readFileSync(hand, "utf8") } : {}) }; };
export const SETTINGS = { "donggri-part1-player-settings-v1": JSON.stringify({ textSpeed: "fast", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: true }) };
export const MUTE = { "part1-audio-mix-v1": JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }) };
/** Written before the app starts, once per tab, so a reload keeps what the app itself saved. */
export const seed = (ctx, entries) => ctx.addInitScript((list) => { try { if (sessionStorage.getItem("__seed")) return; sessionStorage.setItem("__seed", "1"); for (const [k, v] of Object.entries(list)) localStorage.setItem(k, v); } catch { /* blocked storage */ } }, entries);
/** Presses 「작전 계속」 on the title. Returns the screen that opened, or null with the title still standing. */
export async function resume(page, timeout = 45000) {
  // The ending has no gate: its record opens straight on the ending screen.
  const button = page.getByRole("button", { name: /작전 계속/ }).first(), until = Date.now() + timeout;
  for (;;) { if (await button.isVisible().catch(() => false)) { await button.click({ timeout: 5000 }); break; } const now = await screenOf(page); if (now && now !== "PROLOGUE" && !(await page.locator("[data-part1-resume-gate]").count())) return now; if (Date.now() > until) throw new Error("no resume button"); await wait(250); }
  for (let k = 0; k < 60; k += 1) { const s = await screenOf(page); if (s && s !== "PROLOGUE") return s; await wait(250); }
  return null;
}
/** From the title to the first briefing. */
export async function newGame(page, timeout = 45000) {
  await page.locator(".prologue-sequence__play").click({ timeout });
  await page.locator(".prologue-sequence__skip").click({ timeout: 30000 }).catch(() => {});
  await page.locator(".prologue-sequence__enter").click({ timeout: 60000 });
  for (let k = 0; k < 80; k += 1) { if ((await screenOf(page)) === "BRIEFING") return true; await wait(250); }
  return false;
}
const first = async (page, selector) => { const all = page.locator(selector); const n = Math.min(await all.count(), 12); for (let i = 0; i < n; i += 1) { const l = all.nth(i); if (await l.isVisible().catch(() => false) && await l.isEnabled().catch(() => false)) return l; } return null; };
/** One press. Returns { screen, did } ; did = null when nothing could be pressed yet. */
export async function stepOnce(page, { slowVoice = false } = {}) {
  const screen = await screenOf(page);
  const dlg = await first(page, '[role="dialog"] button'); if (dlg) { await dlg.click({ timeout: 5000 }).catch(() => {}); return { screen, did: "dialog" }; }
  const order = {
    PROLOGUE: [".prologue-sequence__enter", ".prologue-sequence__play", ".prologue-sequence__skip"],
    BRIEFING: ["button.primary-action"],
    EVENT: [".choice-card", ".ch01-decision-launcher", '[data-testid="outcome-progression-control"]', ".event-reveal-skip", "button.primary-action"],
    BATTLE: ["[data-part1-settlement-next]", "[data-part1-encounter-settlement]", ".bp-card", ".bp-recovery-card", "button.primary-action"],
    CHAPTER_MAP: ["button.map-node.travel-target.reachable", "button.map-node.reachable:not(.visited):not(.current)", "button.map-node.reachable:not(.current)", "button.map-node.reachable", "button.primary-action"],
    SAFEHOUSE: ["button.primary-action", "button.secondary-action"], DEADLINE_CONSEQUENCE: ["button.primary-action"], RESULT: ["button.primary-action"], FAILURE: ["button.primary-action"],
  }[screen] ?? ["button.primary-action"];
  if (slowVoice && screen === "EVENT" && await page.evaluate(() => (window.__snd?.els ?? []).some((e) => /\/tts\//.test(e.src) && !e.paused && !e.ended))) return { screen, did: "voice" };
  for (const selector of order) { const l = await first(page, selector); if (!l) continue; const text = (await l.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 40); if (screen === "RESULT" && /최종 기록|저장 다시/.test(text)) continue; try { await l.click({ timeout: 5000 }); return { screen, did: `${selector} ${text}` }; } catch (e) { return { screen, did: null, why: String(e.message).split("\n")[0] }; } }
  return { screen, did: null };
}
