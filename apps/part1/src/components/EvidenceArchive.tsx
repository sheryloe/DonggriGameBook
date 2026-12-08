import { useState } from "react";
import { contentLoader } from "../loaders/contentLoader";
import { useGameStore } from "../store/gameStore";
import { EVIDENCE_ARCHIVE_AUTHORITY } from "../utils/evidenceArchive";

interface EvidenceArchiveProps {
  variant?: "modal" | "result";
  chapterId?: string | null;
  eventId?: string | null;
}

export const EvidenceArchive: React.FC<EvidenceArchiveProps> = ({ variant = "modal", chapterId = null }) => {
  // The result panel used to keep only the extraction event's evidence (it grants none), so it never appeared: the chapter's.
  const { evidenceArchive, markEvidenceRead } = useGameStore();
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const entries = Object.values(evidenceArchive)
    .filter((entry) => variant !== "result" || entry.sources.some((source) => source.effectPath !== "legacy_inventory_migration" && source.chapterId === chapterId))
    .sort((left, right) => left.firstDiscoveredAt - right.firstDiscoveredAt || left.itemId.localeCompare(right.itemId));

  if (entries.length === 0) {
    return variant === "modal" ? <div className="empty-msg" data-testid="part1-evidence-archive-empty" style={{ textAlign: "center", padding: "40px", opacity: 0.6 }}>아직 회수한 기록이 없다. 현장에서 물자나 증거를 확보하면 무엇을 어디서 얻었는지 여기에 남는다.</div> : null;
  }

  return (
    <section className="objective-panel tactical-frame" data-testid={`part1-evidence-archive-${variant}`} style={{ background: "rgba(0,0,0,0.36)", border: "1px solid rgba(156,207,214,0.18)", marginTop: variant === "result" ? "16px" : 0 }}>
      {variant === "result" ? <p className="panel-label">회수 기록</p> : null}
      <div style={{ display: "grid", gap: "10px", marginTop: variant === "result" ? "10px" : 0 }}>
        {entries.map((entry) => {
          const authority = EVIDENCE_ARCHIVE_AUTHORITY.find((candidate) => candidate.itemId === entry.itemId);
          const item = contentLoader.getItem(entry.itemId);
          const runtimeSource = entry.sources.find((source) => source.effectPath !== "legacy_inventory_migration" && (variant !== "result" || (source.chapterId === chapterId)));
          const chapter = runtimeSource?.chapterId ? contentLoader.getChapter(runtimeSource.chapterId) : undefined;
          const event = chapter?.events.find((candidate) => candidate.event_id === runtimeSource?.eventId);
          const choice = event?.choices.find((candidate) => candidate.choice_id === runtimeSource?.choiceId);
          const objectiveTexts = (authority?.objectiveIds ?? []).map((objectiveId) => chapter?.objectives.find((objective) => objective.objective_id === objectiveId)?.text).filter((text): text is string => Boolean(text));
          const questTexts = (authority?.questTrackIds ?? []).map((questId) => chapter?.quest_tracks?.find((quest) => quest.quest_track_id === questId)?.summary).filter((text): text is string => Boolean(text));
          const expanded = variant === "result" || openItemId === entry.itemId;
          return (
            <article key={entry.itemId} className="tactical-frame" data-evidence-item-id={entry.itemId} data-read={entry.read ? "true" : "false"} style={{ padding: "14px", background: entry.read ? "rgba(255,255,255,0.02)" : "rgba(156,207,214,0.08)", border: "1px solid rgba(156,207,214,0.16)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                <strong>{item?.name_ko ?? entry.itemId}</strong>
                {variant === "modal" ? (
                  <button type="button" className="secondary-action tactical-frame" onClick={() => { setOpenItemId(expanded ? null : entry.itemId); if (!expanded) markEvidenceRead(entry.itemId); }} style={{ padding: "6px 10px", fontSize: "0.72rem" }}>
                    {expanded ? "접기" : entry.read ? "다시 읽기" : "기록 읽기"}
                  </button>
                ) : null}
              </div>
              {expanded ? (
                <div style={{ display: "grid", gap: "7px", marginTop: "10px", color: "var(--text-muted)", lineHeight: 1.55 }}>
                  <p>{item?.description}</p>
                  {event ? <p><span className="eyebrow">회수 지점</span> {event.title}{choice ? ` · ${choice.label}` : ""}</p> : null}
                  {objectiveTexts.map((text) => <p key={text}><span className="eyebrow">목표</span> {text}</p>)}
                  {questTexts.map((text) => <p key={text}><span className="eyebrow">의뢰</span> {text}</p>)}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
};
