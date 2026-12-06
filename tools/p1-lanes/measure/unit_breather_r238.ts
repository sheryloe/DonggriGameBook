// r238 (USER-20261204-P1-R238-STAMINA-BALANCE): winBreatherGain properties over every stamina 0..100 and several caps, against the rule written in the file header:
//   gain = round((max - stamina) x WIN_BREATHER_FRACTION), never negative, never above the room left, 0 at full stamina, monotone (less stamina never gives less back), and
//   the stamina after the gain never passes the cap (the store clamp would hide an overshoot, so it is checked on the bare numbers). Prints PASS / FAIL.
//   cd <repo> && npx tsx tools/p1-lanes/measure/unit_breather_r238.ts
const R = await import("../../../apps/part1/src/utils/encounterResolver");
let bad = 0; let checks = 0;
const fail = (msg: string) => { bad += 1; if (bad <= 10) console.log("FAIL", msg); };
for (const max of [100, 80, 120]) {
  let prev = Infinity;
  for (let st = 0; st <= max; st += 1) {
    const g = R.winBreatherGain(st, max); checks += 1;
    if (!Number.isInteger(g) || g < 0) fail(`non-integer or negative ${st}/${max} -> ${g}`);
    if (g > max - st) fail(`overshoot ${st}/${max} -> ${g}`);
    if (g !== Math.round((max - st) * R.WIN_BREATHER_FRACTION)) fail(`rule ${st}/${max} -> ${g}`);
    if (st === max && g !== 0) fail(`full stamina gets ${g}`);
    if (g > prev) fail(`not monotone at ${st}/${max}`);
    prev = g;
  }
}
for (const odd of [NaN, -5, Infinity, undefined as unknown as number]) { checks += 1; const g = R.winBreatherGain(odd, 100); if (!Number.isFinite(g) || g < 0 || g > 100) fail(`odd input ${odd} -> ${g}`); }
console.log(`${bad === 0 ? "PASS" : "FAIL"} winBreatherGain checks=${checks} bad=${bad} fraction=${R.WIN_BREATHER_FRACTION} sample 0->${R.winBreatherGain(0, 100)} 30->${R.winBreatherGain(30, 100)} 60->${R.winBreatherGain(60, 100)} 90->${R.winBreatherGain(90, 100)}`);
process.exit(bad === 0 ? 0 : 1);
