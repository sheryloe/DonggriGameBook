import fs from "node:fs";
async function main() {
  const { shouldApplyEffect } = await import("file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src/engine/effectConditions");
  const out: any[] = [];
  for (const [n, id, flags] of [[4, "EV_CH04_ENTRY", { ch03_exit_smoke: true, ch01_archive_opened: true }], [4, "EV_CH04_ENTRY", { ch03_exit_push: true }], [5, "EV_CH05_ENTRY", { ch04_survivors_first: true, ch02_ledger_taken: true }], [5, "EV_CH05_ENTRY", { ch04_medical_crates_first: true }]] as const) {
    const ch = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/ch0${n}.json`, "utf8"));
    const ev = ch.events.find((e: any) => e.event_id === id);
    let value = "";
    for (const eff of ev.on_enter_effects) if (eff.target === "widget_state.route_summary" && shouldApplyEffect(eff, { stats: {}, flags: flags as any, inventory: [] } as any)) value = eff.value;
    out.push({ ch: n, flags, shown: value });
  }
  console.log(JSON.stringify(out, null, 1));
}
main();
