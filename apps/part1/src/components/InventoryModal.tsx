import React from "react";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { categoryLabel, categoryShortLabel, rarityLabel } from "../utils/koreanLabels";
import { getItemUseEffect } from "../utils/survival";
import { itemUseHelpsNow, itemUseWasteReason } from "../utils/itemUseAvailability";
import { requiredChoiceItemCosts } from "../utils/itemSemantics";
import { CONTEXTUAL_ITEM_TRANSACTIONS, inventoryCapacityTruth } from "../utils/inventoryResourceSafety";
import { EvidenceArchive } from "./EvidenceArchive";

const CATEGORIES = ["all", "weapon", "consumable", "gear", "quest", "crafting", "utility", "barter"];

const EQUIPMENT_SLOT_LABELS: Record<string, string> = {
  main_hand: "주무기",
  off_hand: "보조무기",
  tool: "도구",
  mask: "호흡 보호구",
  face: "얼굴",
  body: "몸통",
  outer: "겉옷",
  arms: "팔",
  hands: "손",
  legs: "다리",
  boots: "발",
  backpack: "배낭",
};

function categoryIcon(category: string | null | undefined): string {
  switch (category) {
    case "weapon": return "전";
    case "consumable": return "약";
    case "gear": return "방";
    case "quest": return "문";
    case "crafting": return "재";
    case "utility": return "도";
    default: return "물";
  }
}

// r250: where a dialog gives the focus back when it closes. Safari (macOS and iOS) does not focus a button that a mouse or touch press landed on, so at the moment a dialog opens
// document.activeElement is BODY and the old return (previous element .focus()) had nothing to return to; the next Tab then started from wherever the browser kept its own start point.
// The opener is the focused element when there is one, else the button pressed a moment ago. Opening by keyboard is unchanged (the focused button is the opener).
let lastPress: { element: HTMLElement; at: number } | null = null;

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("button, a[href], summary, [role='button']") : null;
    lastPress = target ? { element: target, at: performance.now() } : null;
  }, true);
}

export function captureOpenerFocus(): HTMLElement | null {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body && active !== document.documentElement) return active;
  if (lastPress && lastPress.element.isConnected && performance.now() - lastPress.at < 1500) return lastPress.element;
  return null;
}

export const InventoryModal: React.FC = () => {
  const { inventory, equippedItems, evidenceArchive, isInventoryOpen, toggleInventory, useInventoryItem, useRuntimeRoleItem, toggleEquipment, currentChapterId, currentEventId, flags, stats, executeContextualItemTransaction } = useGameStore();
  const [filter, setFilter] = React.useState("all");
  const [view, setView] = React.useState<"inventory" | "archive">("inventory");
  const dialogRef = React.useRef<HTMLElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!isInventoryOpen) return;
    previousFocusRef.current = captureOpenerFocus();
    window.setTimeout(() => dialogRef.current?.focus(), 0);
    return () => previousFocusRef.current?.focus();
  }, [isInventoryOpen]);

  if (!isInventoryOpen) return null;

  // Gamer review 59: the bag never said which of these the chapter's own choices ask for, so spending felt blind.
  const chapterChoiceItems = ((): Set<string> => {
    const wanted = new Set<string>();
    const chapter = contentLoader.getChapter(currentChapterId ?? "");
    for (const event of chapter?.events ?? []) {
      for (const choice of event.choices ?? []) {
        for (const itemId of Object.keys(requiredChoiceItemCosts(choice))) wanted.add(itemId);
        for (const condition of choice.conditions ?? []) {
          for (const token of String(condition).split(/[|,]/u)) {
            const match = /item:([A-Za-z0-9_]+)/u.exec(token);
            if (match) wanted.add(match[1]);
          }
        }
      }
    }
    return wanted;
  })();
  const visibleItems = filter === "all" ? inventory : inventory.filter((item) => contentLoader.getItem(item.item_id)?.category === filter);
  // Gamer review 59: what this chapter asks for comes first, then what can be used right now, then the rest.
  const itemRank = (itemId: string): number => {
    if (chapterChoiceItems.has(itemId)) return 0;
    return getItemUseEffect(contentLoader.getItem(itemId)) ? 1 : 2;
  };
  const filteredItems = [...visibleItems].sort((left, right) => itemRank(left.item_id) - itemRank(right.item_id));
  const totalCount = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const totalWeight = inventory.reduce((sum, item) => sum + (Number(contentLoader.getItem(item.item_id)?.weight ?? 0) * item.quantity), 0);
  const totalValue = inventory.reduce((sum, item) => sum + (Number(contentLoader.getItem(item.item_id)?.value ?? 0) * item.quantity), 0);
  const usableCount = inventory.filter((item) => {
    const effect = getItemUseEffect(contentLoader.getItem(item.item_id));
    return Boolean(effect) && itemUseHelpsNow(stats, effect!);
  }).length;
  const capacity = inventoryCapacityTruth(inventory, (itemId) => contentLoader.getItem(itemId));
  const contextualTransactions = CONTEXTUAL_ITEM_TRANSACTIONS.filter((entry) => entry.chapterId === currentChapterId && entry.eventId === currentEventId && !flags[entry.flag]);
  const quantities = new Map(inventory.map((entry) => [entry.item_id, Number(entry.quantity ?? 0)]));
  const unreadEvidenceCount = Object.values(evidenceArchive).filter((entry) => !entry.read).length;
  const handleDialogKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      toggleInventory();
      return;
    }

    if (event.key !== "Tab") return;
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])") ?? []).filter((element) => !element.hasAttribute("disabled"));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    const inside = dialogRef.current?.contains(document.activeElement) && document.activeElement !== dialogRef.current;
    if (event.shiftKey && (document.activeElement === first || !inside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="modal-overlay" onClick={toggleInventory} style={{ backdropFilter: "blur(12px)" }}>
      <section ref={dialogRef} className="modal-content glass-panel tactical-frame scrollbar-hide" role="dialog" aria-modal="true" aria-labelledby="inventory-title" tabIndex={-1} onKeyDown={handleDialogKeyDown} onClick={(event) => event.stopPropagation()} style={{ border: "none", background: "rgba(5, 7, 8, 0.98)", maxWidth: "800px", animation: "fadeIn 0.3s both" }}>
        <div className="scanline-overlay" />
        {/* r250: a div, not a header. A header inside a role="dialog" section is exposed as a second banner landmark next to the HUD's (axe landmark-no-duplicate-banner / landmark-unique); the dialog's name comes from aria-labelledby="inventory-title", the look from .modal-header. */}
        <div className="modal-header">
          <div>
            <p className="eyebrow" data-text="보관함">보관함</p>
            <h2 id="inventory-title" style={{ fontFamily: "var(--heading-font)", textTransform: "none" }}>{view === "inventory" ? "회수 물자" : "회수 기록"}</h2>
            {view === "inventory" ? <p style={{ marginTop: "6px", color: "var(--text-muted)", lineHeight: 1.5 }}>탈출에 성공하면 이 물자를 들고 다음 구역으로 갑니다. 무게와 회복 수단, 거래할 수 있는 값이 다음 판단을 바꿉니다.</p> : null}
          </div>
          <button className="close-btn tactical-frame" type="button" onClick={toggleInventory} style={{ border: "none", background: "rgba(227, 75, 75, 0.15)", color: "#ffb0a8" }}>닫기</button>
        </div>

        <div className="inventory-tabs" role="tablist" aria-label="보관함 보기" style={{ marginBottom: "18px" }}>
          <button type="button" role="tab" aria-selected={view === "inventory"} className={`tab-btn tactical-frame ${view === "inventory" ? "active" : ""}`} onClick={() => setView("inventory")}>회수 물자</button>
          <button type="button" role="tab" aria-selected={view === "archive"} className={`tab-btn tactical-frame ${view === "archive" ? "active" : ""}`} onClick={() => setView("archive")}>회수 기록{unreadEvidenceCount > 0 ? ` · ${unreadEvidenceCount}` : ""}</button>
        </div>

        {view === "archive" ? <EvidenceArchive /> : <>

        <div className="result-stats inventory-summary" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "10px", margin: "0 0 18px" }}>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(156,207,214,0.08)" }}><span className="eyebrow">보관 수량</span><strong>{totalCount}개</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(156,207,214,0.08)" }}><span className="eyebrow">총 무게</span><strong>{totalWeight.toFixed(1)}kg</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(156,207,214,0.08)" }}><span className="eyebrow">회수 가치</span><strong>{totalValue}</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: "rgba(156,207,214,0.08)" }}><span className="eyebrow">즉시 사용</span><strong>{usableCount}종</strong></div>
          <div className="tactical-frame" style={{ border: "none", background: capacity.overCapacitySlots > 0 ? "rgba(227,75,75,0.13)" : "rgba(156,207,214,0.08)" }}><span className="eyebrow">적재 슬롯</span><strong>{capacity.occupiedSlots}/{capacity.capacitySlots}</strong></div>
        </div>

        {capacity.overCapacitySlots > 0 ? <p className="log-warning" style={{ margin: "0 0 16px" }}>적재 한도를 {capacity.overCapacitySlots}칸 초과했습니다. 물자는 버려지지 않으며 필수·기록 물자도 계속 사용할 수 있습니다.</p> : null}

        {contextualTransactions.length > 0 ? (
          <div className="tactical-frame" style={{ marginBottom: "18px", padding: "12px", border: "1px solid rgba(156,207,214,0.18)" }}>
            <p className="eyebrow">현장 물자 처리</p>
            {contextualTransactions.map((transaction) => {
              const enabled = transaction.inputs.every((input) => Number(quantities.get(input.itemId) ?? 0) >= input.quantity);
              // Safehouse/HUD review 11: a greyed-out exchange never said what it was waiting for.
              const missing = transaction.inputs
                .filter((input) => Number(quantities.get(input.itemId) ?? 0) < input.quantity)
                .map((input) => `${contentLoader.getItem(input.itemId)?.name_ko ?? "물자"} ${input.quantity}개(현재 ${Number(quantities.get(input.itemId) ?? 0)}개)`);
              return (
                <div key={transaction.id}>
                  <button type="button" className="secondary-action tactical-frame" disabled={!enabled} aria-describedby={enabled ? undefined : `${transaction.id}-missing`} onClick={() => executeContextualItemTransaction(transaction.id)} style={{ marginTop: "8px", padding: "8px 12px" }}>{transaction.label}</button>
                  {enabled ? null : <p id={`${transaction.id}-missing`} className="item-desc" data-contextual-missing="true" style={{ margin: "6px 0 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>필요: {missing.join(", ")}</p>}
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="inventory-tabs scrollbar-hide" style={{ marginBottom: "24px", borderBottom: "1px solid rgba(156, 207, 214, 0.1)", paddingBottom: "12px" }}>
          {CATEGORIES.map((category) => (
            <button key={category} type="button" aria-pressed={filter === category} className={`tab-btn tactical-frame ${filter === category ? "active" : ""}`} onClick={() => setFilter(category)} style={{ fontSize: "0.7rem", fontFamily: "var(--mono-family)", border: "none", background: filter === category ? "var(--accent-color)" : "rgba(255,255,255,0.03)" }}>
              {categoryLabel(category)}
            </button>
          ))}
        </div>

        <div className="inventory-grid scrollbar-hide" style={{ maxHeight: "60vh", overflowY: "auto", padding: "10px" }}>
          {filteredItems.length === 0 ? (
            // r124 review 59: the glitch layers repeated 「보관 중인 물자가 없다.」 over the sentence, so it read twice; an
            // information line is shown once, plainly.
            <div className="empty-msg" data-inventory-empty="true" style={{ textAlign: "center", padding: "40px", opacity: 0.6 }}>
              {inventory.length > 0 ? "이 분류에 든 물자가 없습니다." : "보관 중인 물자가 없습니다. 수색과 조우 보상으로 모읍니다."}
            </div>
          ) : (
            filteredItems.map((item) => {
              const itemData = contentLoader.getItem(item.item_id);
              const rarity = itemData?.rarity ?? "common";
              const rarityColor = rarity === "epic" ? "#e8c66b" : rarity === "rare" ? "#9ccfd6" : "#a9b0ad";
              const glowClass = rarity === "epic" ? "rarity-glow-epic" : rarity === "rare" ? "rarity-glow-rare" : "";
              const useEffect = getItemUseEffect(itemData);
              const equipmentSlot = itemData?.equip_slot?.trim();
              const isEquipped = Boolean(equipmentSlot && equippedItems[equipmentSlot] === item.item_id);
              // Safehouse/HUD review 5: equipping only matters for weapons (runtime roles) and cut-resistant gear; bags count
              // while carried and the other gear stats are read nowhere, so their 「장착」 button did nothing.
              const equipMatters = Boolean(equipmentSlot && ((itemData?.runtime_roles?.length ?? 0) > 0 || Number(itemData?.stats?.cut_resist ?? 0) > 0));
              // Gamer review 61: the store refuses a use that would change nothing, so the button says so instead of doing nothing.
              const useIsNoop = item.item_id === "itm_portable_charger"
                ? Number(stats.battery_charge ?? 0) >= 100
                : Boolean(useEffect && !itemUseHelpsNow(stats, useEffect));
              return (
                <article key={item.item_id} className={`inventory-item-card tactical-frame ${glowClass}`} style={{ background: "rgba(255,255,255,0.02)", border: `1px solid ${rarityColor}22`, marginBottom: "12px", transition: "transform 0.2s" }}>
                  <div className="item-icon" aria-hidden="true" style={{ background: "rgba(0,0,0,0.5)", color: rarityColor, border: `1px solid ${rarityColor}44`, fontSize: "1rem" }}>{categoryIcon(itemData?.category)}</div>
                  <div className="item-info">
                    <div className="item-header">
                      <span className="item-name" style={{ color: rarityColor, fontWeight: 900, fontSize: "1.1rem" }}>{itemData?.name_ko ?? item.item_id}</span>
                      <span className="item-qty" style={{ fontFamily: "var(--mono-family)", color: "var(--accent-color)" }}>x{item.quantity}</span>
                    </div>
                    <p className="item-desc" style={{ fontSize: "0.9rem", marginTop: "4px", color: "var(--text-muted)" }}>{itemData?.description ?? "물자 설명이 아직 기록되지 않았습니다."}</p>
                    <div className="item-meta" style={{ marginTop: "10px", display: "flex", gap: "12px", fontSize: "0.7rem", fontFamily: "var(--mono-family)", color: "var(--text-muted)" }}>
                      <span style={{ color: rarityColor }}>[{rarityLabel(rarity)}]</span>
                      {itemData?.weight ? <span>무게: {itemData.weight}kg</span> : null}
                      {itemData?.category ? <span>분류: {categoryShortLabel(itemData.category)}</span> : null}
                      {chapterChoiceItems.has(item.item_id) ? <span data-inventory-choice-item="true" style={{ color: "var(--gold-color)", opacity: 1 }}>이 장의 선택에 쓰임</span> : null}
                    </div>
                    {useEffect || item.item_id === "itm_portable_charger" ? (
                      <button
                        className="secondary-action tactical-frame"
                        type="button"
                        disabled={useIsNoop}
                        data-item-use-noop={useIsNoop ? "true" : undefined}
                        title={useIsNoop ? (item.item_id === "itm_portable_charger" ? "지금은 배터리가 가득이라 써도 달라지는 것이 없습니다." : itemUseWasteReason(stats, useEffect!)) : undefined}
                        onClick={() => item.item_id === "itm_portable_charger" ? useRuntimeRoleItem(item.item_id) : useInventoryItem(item.item_id)}
                        style={{ marginTop: "12px", padding: "8px 12px", fontSize: "0.78rem" }}
                      >
                        {useIsNoop ? "지금은 변화 없음" : `사용 · ${item.item_id === "itm_portable_charger" ? "배터리 +25" : useEffect?.label ?? ""}`}
                      </button>
                    ) : null}
                    {equipmentSlot === "backpack" ? <p className="item-desc" data-inventory-carry-note="true" style={{ marginTop: "8px", fontSize: "0.8rem", color: "var(--text-muted)" }}>가지고만 있어도 보관 칸에 적용됩니다.</p> : null}
                    {equipmentSlot && (equipMatters || isEquipped) ? (
                      <button
                        className="secondary-action tactical-frame"
                        type="button"
                        data-part1-equipment-action={isEquipped ? "unequip" : "equip"}
                        data-equipment-slot={equipmentSlot}
                        aria-pressed={isEquipped}
                        onClick={() => toggleEquipment(item.item_id)}
                        style={{ marginTop: "12px", marginLeft: useEffect || item.item_id === "itm_portable_charger" ? "8px" : 0, padding: "8px 12px", fontSize: "0.78rem" }}
                      >
                        {isEquipped ? "해제" : "장착"} · {EQUIPMENT_SLOT_LABELS[equipmentSlot] ?? "장비"}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
        </>}
      </section>
    </div>
  );
};
