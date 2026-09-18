import { runReleaseScorePromotionSelfTests } from "./lib/part2-4-release-score-promotion.mjs";

const result = runReleaseScorePromotionSelfTests();
console.log(`[part2-4-release-score] pass=${result.pass} tests=${result.tests.join(",")} releaseGo=${result.release_go_allowed}`);
if (!result.pass || result.release_go_allowed !== false) process.exit(1);
