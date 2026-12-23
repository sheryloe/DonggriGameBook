import fs from "node:fs";
import { checkConditions } from "../apps/part1/src/engine/conditions";
import { canAffordChoiceItemCosts } from "../apps/part1/src/utils/itemSemantics";
import type { Choice, GameState } from "../apps/part1/src/types/game";

type Request = {
  conditions: string[];
  state: Pick<GameState, "stats" | "flags" | "inventory">;
  choice?: Choice;
};

const requests = JSON.parse(fs.readFileSync(0, "utf8")) as Request[];
const results = requests.map((request) => ({
  conditions_met: checkConditions(request.conditions, request.state),
  affordable: request.choice ? canAffordChoiceItemCosts(request.choice, request.state.inventory) : true,
}));
process.stdout.write(JSON.stringify(results));
