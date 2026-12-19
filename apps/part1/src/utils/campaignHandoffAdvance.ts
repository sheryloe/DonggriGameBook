export type Part1CampaignHandoffAdvance = "advance" | "blocked";

export function resolvePart1CampaignHandoffAdvance(requiresHandoff: boolean, persisted: boolean): Part1CampaignHandoffAdvance {
  return requiresHandoff && !persisted ? "blocked" : "advance";
}
