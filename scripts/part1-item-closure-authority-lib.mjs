import { createHash } from "node:crypto";

export const REQUIRED_GATE_IDS = [
  "itm_ammo_9mm",
  "itm_boat_fuel_can",
  "itm_climbing_hook",
  "itm_delivery_badge",
  "itm_flashlight",
  "itm_mask_filter_basic",
  "itm_route_clearance_pangyo",
  "itm_security_badge",
];

const QUEST_STAGE = new Set([
  "objective_or_quest_evidence",
  "held_story_evidence_without_objective_ref",
]);

export const F17_EXECUTABLE_CONSUMERS = Object.freeze({
  itm_backpack_field_6: [{ kind: "runtime_capacity", ref: "apps/part1/src/utils/inventoryResourceSafety.ts#inventoryCapacityTruth" }],
  itm_backpack_salvage_10: [{ kind: "runtime_capacity", ref: "apps/part1/src/utils/inventoryResourceSafety.ts#inventoryCapacityTruth" }],
  itm_flashlight: [{ kind: "condition_gate", ref: "CH01/YD-03->YD-04/item:itm_flashlight>=1" }],
  itm_emergency_line_reel: [{ kind: "typed_encounter_role", ref: "part1.item-runtime-role-authority/rescue_utility" }],
  itm_pipe_rusted: [{ kind: "typed_encounter_role", ref: "part1.item-runtime-role-authority/main_hand" }],
  itm_portable_charger: [{ kind: "typed_item_use", ref: "part1.item-runtime-role-authority/power_support" }],
  itm_service_pistol: [{ kind: "typed_encounter_role", ref: "part1.item-runtime-role-authority/main_hand+itm_ammo_9mm" }],
  itm_signal_flare: [{ kind: "typed_item_use", ref: "apps/part1/src/store/gameStore.ts#useInventoryItem" }],
  itm_micro_fuse: [{ kind: "event_effect", ref: "F17/EV_CH01_POWER_RELAY/f17_ch01_precision_relay" }],
  itm_box_label_roll: [{ kind: "event_effect", ref: "F17/EV_CH04_EXTRACTION_PREP/f17_ch04_verified_med_crate" }],
  itm_container_seal: [{ kind: "event_effect", ref: "F17/EV_CH04_EXTRACTION_PREP/f17_ch04_verified_med_crate" }],
  itm_med_crate_tag: [{ kind: "event_effect", ref: "F17/EV_CH04_EXTRACTION_PREP/f17_ch04_verified_med_crate" }],
  itm_battery_cell_salvage: [{ kind: "event_effect", ref: "F17/EV_CH05_SERVER_PURGE/f17_ch05_server_stabilization" }],
  itm_cable_tie: [{ kind: "event_effect", ref: "F17/EV_CH05_SERVER_PURGE/f17_ch05_server_stabilization" }],
  itm_thermal_paste: [{ kind: "event_effect", ref: "F17/EV_CH05_SERVER_PURGE/f17_ch05_server_stabilization" }],
});

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function proposedClosure(row) {
  const contract = row.gameplay_semantics.contract;
  const questStatus = row.narrative_semantics.quest_meaning.status;
  if (QUEST_STAGE.has(questStatus)) {
    return {
      stage: "F-18",
      route: "persistent_archive_or_quest_resolution",
      reason: "획득 문서·증거와 퀘스트 완료/후속 반응을 실행 가능한 영수증으로 연결한다.",
    };
  }
  if (contract === "passive_equipment_or_inventory_only") {
    return {
      stage: "F-17",
      route: "typed_capacity_or_passive_equipment",
      reason: "장비의 실제 수용량·보호 효과를 타입 권위와 저장 상태로 증명한다.",
    };
  }
  if (contract === "combat_stat_or_inventory_only" || contract === "held_utility_or_route_key") {
    return {
      stage: "typed-encounter",
      route: "typed_encounter_role",
      reason: "item_id 정규식 추론을 금지하고 명시적 encounter role과 전투/경로 영수증을 연결한다.",
    };
  }
  if (contract === "declared_typed_effects") {
    return {
      stage: "F-17",
      route: "typed_item_use_receipt",
      reason: "타입 효과 사용·소모와 결과 영수증을 실행 경로로 증명한다.",
    };
  }
  return {
    stage: "F-17",
    route: "real_recipe_barter_or_remove_from_active_loot",
    reason: "실제 제작·교환 소비자를 구현하거나 활성 루팅에서 제외한다. 보상 살포로 닫지 않는다.",
  };
}

function payoffFor(row, archiveById) {
  const consumers = effectiveConsumers(row, archiveById);
  if (consumers.length === 0) return { status: "open", kind: null, refs: [], reason: "active_consumer_or_payoff_missing" };
  const kinds = new Set(consumers.map((entry) => entry.kind));
  const kind = kinds.has("condition_gate") ? "route_or_access"
    : kinds.has("typed_item_use") ? "resource_state"
      : kinds.has("event_effect") ? "resource_or_route_exchange"
        : kinds.has("evidence_archive") ? "persistent_evidence_archive"
        : "runtime_consumer";
  return { status: "witnessed", kind, refs: consumers.map((entry) => entry.ref), reason: null };
}

function effectiveConsumers(row, archiveById) {
  const authored = row.consumption_context.actual_consumers ?? [];
  if (authored.length > 0) return authored;
  const f17 = F17_EXECUTABLE_CONSUMERS[row.item_id] ?? [];
  if (f17.length > 0) return f17;
  return archiveById.has(row.item_id) ? [{ kind: "evidence_archive", ref: `private/content/data/part1.evidence-archive-authority.json#${row.item_id}` }] : [];
}

export function buildClosureAuthority(semanticAuthority, independentReview, evidenceArchiveAuthority, evidenceArchiveRuntimeSource) {
  const reviewById = new Map((independentReview?.items ?? []).map((row) => [row.item_id, row]));
  const archiveById = new Map((evidenceArchiveAuthority?.entries ?? []).map((row) => [row.item_id, row]));
  const rows = semanticAuthority.items.map((item) => {
    const producers = item.acquisition_context.actual_producers ?? [];
    const consumers = effectiveConsumers(item, archiveById);
    const preserved = producers.length === 0;
    const gap = producers.length > 0 && consumers.length === 0;
    const proposed = proposedClosure(item);
    return {
      item_id: item.item_id,
      closure_class: preserved
        ? item.chapter_availability.status
        : gap ? "active_open_gap" : "executable_direct",
      provenance: {
        catalog: "private/content/data/inventory.items.json",
        introduced_in: item.chapter_availability.introduced_in,
        producer_refs: producers.map((entry) => entry.ref),
        dormant_refs: (item.acquisition_context.dormant_definitions ?? []).map((entry) => entry.ref),
      },
      producer: {
        status: item.acquisition_context.status,
        refs: producers.map((entry) => entry.ref),
      },
      consumer: {
        status: consumers.length > 0 ? "active_runtime_consumer" : item.consumption_context.status,
        refs: consumers.map((entry) => entry.ref),
      },
      payoff: payoffFor(item, archiveById),
      required_gate: {
        required: REQUIRED_GATE_IDS.includes(item.item_id),
        witness_status: REQUIRED_GATE_IDS.includes(item.item_id) ? "verified_by_executable_audit" : "not_required",
      },
      preservation: preserved ? {
        required: true,
        reason: item.preservation.disposition,
        disposition: item.chapter_availability.status === "preserved_dormant"
          ? "future_route_review"
          : "canon_only_or_future_route",
        proposed_future_route: proposed.route,
        independent_review: reviewById.get(item.item_id)?.accepted === true
          && reviewById.get(item.item_id)?.review_decision === "preservation_accepted"
          ? {
            status: "accepted",
            reviewer: independentReview.reviewer.identity,
            decision: reviewById.get(item.item_id).review_decision,
            source_fingerprint: independentReview.authority_binding.sha256,
            reviewed_at: independentReview.reviewed_at,
            review_authority_sha256: sha256(`${JSON.stringify(independentReview, null, 2)}\n`),
          }
          : {
            status: "pending",
            reviewer: null,
            decision: null,
            source_fingerprint: null,
            reviewed_at: null,
            review_authority_sha256: null,
          },
      } : {
        required: false,
        reason: null,
        disposition: "active_p1",
        proposed_future_route: null,
        independent_review: null,
      },
      gap: gap ? {
        status: "open",
        reason: "active_item_has_no_executable_consumer_or_payoff",
        next_stage: proposed.stage,
        proposed_route: proposed.route,
        closure_reason: proposed.reason,
      } : {
        status: "closed",
        reason: preserved ? "preservation_review_required_not_runtime_reward" : "direct_consumer_witness_present",
        next_stage: null,
        proposed_route: null,
        closure_reason: null,
      },
    };
  });
  const count = (predicate) => rows.filter(predicate).length;
  return {
    schema: "donggrol.p1-item-closure-authority.v1",
    version: "1.0.0",
    policy: {
      no_reward_sprinkling: true,
      no_spoiler_discovery: true,
      regex_item_role_is_not_a_consumer_witness: true,
      preserved_rows_require_independent_acceptance: true,
    },
    source: {
      semantic_authority: "private/content/data/part1.item-semantic-authority.json",
      semantic_authority_sha256: sha256(`${JSON.stringify(semanticAuthority, null, 2)}\n`),
      independent_review: "private/content/data/part1.item-payoff-independent-review.json",
      independent_review_sha256: independentReview ? sha256(`${JSON.stringify(independentReview, null, 2)}\n`) : null,
      evidence_archive_authority: "private/content/data/part1.evidence-archive-authority.json",
      evidence_archive_authority_sha256: evidenceArchiveAuthority ? sha256(`${JSON.stringify(evidenceArchiveAuthority, null, 2)}\n`) : null,
      evidence_archive_runtime: "apps/part1/src/utils/evidenceArchive.ts",
      evidence_archive_runtime_sha256: evidenceArchiveRuntimeSource ? sha256(evidenceArchiveRuntimeSource) : null,
    },
    counts: {
      total: rows.length,
      executable_direct: count((row) => row.closure_class === "executable_direct"),
      executable_archive: count((row) => row.payoff.kind === "persistent_evidence_archive"),
      active_open_gap: count((row) => row.closure_class === "active_open_gap"),
      preserved: count((row) => row.preservation.required),
      preserved_dormant: count((row) => row.closure_class === "preserved_dormant"),
      preserved_canon_only: count((row) => row.closure_class === "preserved_canon_only"),
      required_gate: count((row) => row.required_gate.required),
      preservation_review_pending: count((row) => row.preservation.independent_review?.status !== undefined && row.preservation.independent_review.status !== "accepted"),
    },
    rows,
  };
}
