import { resolvePart1RuntimeArtUrl, resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime/part1-assets";
import { PART1_IMMUTABLE_MEDIA_INDEX_METADATA } from "@donggrol/app-runtime/part1-media-index";
import { approvedVoiceCueForEvent, approvedVoiceCuesForEventLines, orderLineCuesByScene } from "../content/approvedVoiceManifest";
import runtimeClosure from "../content/runtimeClosure.json";
import { resolvePart1BgmCue } from "../utils/bgm";
import type { Chapter, Encounter, Enemy, Item, LootTable, UIFlow } from "../types/game";
import {
  emitPart1ResourceState,
  fetchPart1Text,
  PART1_BOOTSTRAP_FETCH_TIMEOUT_MS,
  preloadPart1Audio,
  preloadPart1Image,
  sha256Text,
  type Part1ResourceKind,
} from "./runtimeLoadPolicy";
import { assertPart1RuntimeClosure } from "./runtimeClosure";

const PART1_CONTENT_SCHEMA = "donggrol.p1_runtime_content.v1";
const PART1_CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"] as const;
type Part1ChapterId = (typeof PART1_CHAPTER_IDS)[number];

type ContentDescriptor = {
  chapter_id: string | null;
  url: string;
  bytes: number;
  sha256: string;
};

type Part1ContentIndex = {
  schema: string;
  source_full_pack: { path: string; bytes: number; sha256: string };
  chapter_order: string[];
  bootstrap: ContentDescriptor;
  chapters: Record<string, ContentDescriptor>;
};

type Part1Bootstrap = {
  schema: string;
  chapter_order: string[];
  chapters: Record<string, Chapter>;
  ui_flows: Record<string, UIFlow>;
  stats_registry: Record<string, unknown>;
  npcs: Record<string, unknown>;
  enemies: Record<string, Enemy>;
  items: Record<string, Item>;
  loot_tables: Record<string, LootTable>;
  encounter_tables: Record<string, Encounter>;
  legacy_reconciliation_chapters: Chapter[];
};

type Part1ChapterChunk = {
  schema: string;
  chapter_id: string;
  chapter: Chapter;
  ui_flow: UIFlow;
};

export interface GameContentBundle {
  chapters: Record<string, Chapter>;
  items: Record<string, Item>;
  uiFlows: Record<string, UIFlow>;
  registry: {
    npcs: Record<string, unknown>;
    enemies: Record<string, Enemy>;
    stats: Record<string, unknown>;
    encounter_tables: Record<string, Encounter>;
    loot_tables: Record<string, LootTable>;
  };
}

function normalizeKey(value: string | null | undefined): string | null {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed.replace(/^(flag|item|loot):/u, "") : null;
}

function isPart1ChapterId(value: string | null | undefined): value is Part1ChapterId {
  return PART1_CHAPTER_IDS.includes(String(value ?? "") as Part1ChapterId);
}

function parseJson<T>(text: string, resourceId: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`part1_content_json_invalid:${resourceId}`);
  }
}

/** r210 (final review N2): the chapter files keep one address per chapter. A tab opened before a release holds the old index, so the new file's size or hash no longer matches it.
 *  Asking again returns the same file, so the notice for this failure offers a reload instead of a retry (App.tsx). */
export function isPart1StaleReleaseDetail(detail: { kind: string; message: string } | undefined): boolean {
  return detail?.kind === "content" && /^part1_content_(bytes|sha256)_mismatch:/u.test(detail.message);
}

async function validateDescriptor(text: string, descriptor: ContentDescriptor): Promise<void> {
  // r211 (E9): a 200 answer that is a web page (a Wi-Fi sign-in page, a fallback index.html) is not a newer release; it fails like any other bad answer and the notice offers a retry.
  if (/^\s*</u.test(text)) throw new Error(`part1_content_html_response:${descriptor.url}`);
  const bytes = new TextEncoder().encode(text).byteLength;
  if (bytes !== descriptor.bytes) throw new Error(`part1_content_bytes_mismatch:${descriptor.url}:${bytes}:${descriptor.bytes}`);
  const hash = await sha256Text(text);
  if (hash !== descriptor.sha256) throw new Error(`part1_content_sha256_mismatch:${descriptor.url}:${hash}:${descriptor.sha256}`);
}

// Lighter copies of the CH01 first-load art (same picture, original files untouched). Screens <= 600px get the 750px-wide _m750 copy;
// wider screens get the _d1024 copy (native width, lower webp quality). The original is used when a copy is not in the media index or fails to load.
const PART1_NARROW_SCREEN_QUERY = "(max-width: 600px)";
const PART1_NARROW_ART: Readonly<Record<string, string>> = {
  "/generated/images/poster_ch01_yeouido_ash.webp": "/generated/images/poster_ch01_yeouido_ash_m750.webp",
  "/generated/images/teaser_ch01_preclimax.webp": "/generated/images/teaser_ch01_preclimax_m750.webp",
  "/generated/images/teaser_ch01_pressure.webp": "/generated/images/teaser_ch01_pressure_m750.webp",
  "/generated/images/teaser_ch01_entry.webp": "/generated/images/teaser_ch01_entry_m750.webp",
  "/generated/images/portrait_npc_yoon_haein_ch01_anchor.webp": "/generated/images/portrait_npc_yoon_haein_ch01_anchor_m750.webp",
  "/generated/images/bg_ch01_yeouido_ash_primary_v02.webp": "/generated/images/bg_ch01_yeouido_ash_primary_v02_m750.webp",
  "/generated/images/bg_ch01_yeouido_ash_primary.webp": "/generated/images/bg_ch01_yeouido_ash_primary_m750.webp",
};
const PART1_WIDE_ART: Readonly<Record<string, string>> = {
  "/generated/images/poster_ch01_yeouido_ash.webp": "/generated/images/poster_ch01_yeouido_ash_d1024.webp",
  "/generated/images/teaser_ch01_preclimax.webp": "/generated/images/teaser_ch01_preclimax_d1024.webp",
  "/generated/images/teaser_ch01_pressure.webp": "/generated/images/teaser_ch01_pressure_d1024.webp",
  "/generated/images/teaser_ch01_entry.webp": "/generated/images/teaser_ch01_entry_d1024.webp",
  "/generated/images/portrait_npc_yoon_haein_ch01_anchor.webp": "/generated/images/portrait_npc_yoon_haein_ch01_anchor_d1024.webp",
  "/generated/images/bg_ch01_yeouido_ash_primary_v02.webp": "/generated/images/bg_ch01_yeouido_ash_primary_v02_d1024.webp",
  "/generated/images/bg_ch01_yeouido_ash_primary.webp": "/generated/images/bg_ch01_yeouido_ash_primary_d1024.webp",
};
// r264: event scene art for these events only. The chapter files keep their art_key, which the map and the battle screen read too.
// A value is an existing art key (resolved for the event's chapter) or a literal image path.
const PART1_EVENT_ART: Readonly<Record<string, string>> = {
  EV_CH01_BOSS_BROADCAST_OUTCOME_FIGHT: "p1_ch01_yellow_radio_record_warning",
  EV_CH01_BRIEFING: "/generated/images/bg_ch01_hub_scheduling_room_v01.webp",
  EV_CH01_LOBBY_LOCKDOWN: "p1_ch01_abandoned_broadcast_lobby",
  EV_CH02_BLACKMARKET: "/generated/images/bg_ch02_blackmarket_tent_v01.webp",
  EV_CH02_BLACKMARKET_LEDGER: "/generated/images/bg_ch02_blackmarket_tent_v01.webp",
  EV_CH02_CHANNEL_CLEAR: "bg_cold_storage",
  EV_CH02_DROWNED_AMBUSH: "bg_flooded_pier",
  EV_CH02_DROWNED_AMBUSH_OUTCOME_PUSH: "bg_flooded_pier",
  EV_CH02_DROWNED_AMBUSH_OUTCOME_WAIT: "bg_flooded_pier",
  EV_CH02_ENTRY: "bg_saetgang_entry",
  EV_CH02_GATE_ASSAULT: "bg_sluice_control",
  EV_CH02_GATE_ASSAULT_OUTCOME_ASSAULT: "bg_sluice_control",
  EV_CH02_GATE_ASSAULT_OUTCOME_NEGOTIATE: "bg_sluice_control",
  EV_CH02_SLUICE_DIAGNOSTIC: "bg_sluice_control",
  EV_CH03_BOSS_GARDEN_OUTCOME_LENS: "bg_rooftop_escape",
  EV_CH03_BOSS_GARDEN_OUTCOME_PEOPLE: "bg_rooftop_escape",
  EV_CH03_GARDEN_APPROACH: "/generated/images/teaser_ch03_preclimax.webp",
  EV_CH03_GARDEN_APPROACH_OUTCOME_CROSSCHECK: "/generated/images/teaser_ch03_preclimax.webp",
  EV_CH03_GARDEN_APPROACH_OUTCOME_RECORD: "/generated/images/teaser_ch03_preclimax.webp",
  EV_CH04_BOSS_PICKER_OUTCOME_CUT: "briefing_p1_ch04",
  EV_CH04_ENTRY: "bg_delivery_tunnel",
  EV_CH04_ENTRY_OUTCOME_CAPACITOR: "bg_delivery_tunnel",
  EV_CH04_ENTRY_OUTCOME_GO: "bg_delivery_tunnel",
  EV_CH04_ENTRY_OUTCOME_LENS: "bg_delivery_tunnel",
  EV_CH05_ENTRY: "bg_pangyo_interchange",
  EV_CH05_ENTRY_OUTCOME_BADGE: "bg_pangyo_lobby",
  EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_FIRST: "p1_ch05_isolation_window",
  EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT: "p1_ch05_isolation_window",
  EV_CH05_PREP_FINAL: "bg_arkp_exit",
};
// r264: vertical focus (%) of the phone art strip, by art value: where the place or prop sits in the source picture. Others use 55.
const PART1_ART_STRIP_FOCUS: Readonly<Record<string, number>> = {
  bg_flooded_pier: 75,
  "/generated/images/teaser_ch03_preclimax.webp": 65,
  bg_delivery_tunnel: 45,
  bg_pangyo_interchange: 45,
  bg_rooftop_escape: 25,
  p1_ch05_isolation_window: 20,
};
const lightArtByUrl = new Map<string, { original: string; copy: string }>();
const brokenLightArt = new Set<string>();
let lightArtGuardInstalled = false;

const absoluteUrl = (url: string): string => (typeof document === "undefined" ? url : new URL(url, document.baseURI).href);

function useNarrowArt(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(PART1_NARROW_SCREEN_QUERY).matches;
}

function preferLightArt(url: string | null): string | null {
  if (!url) return url;
  const copy = (useNarrowArt() ? PART1_NARROW_ART : PART1_WIDE_ART)[/\/generated\/images\/[^/?#]+\.webp$/u.exec(url)?.[0] ?? ""];
  if (!copy || brokenLightArt.has(copy)) return url;
  let copyUrl: string;
  try { copyUrl = resolvePart1RuntimeAssetUrl(copy); } catch { return url; }
  lightArtByUrl.set(absoluteUrl(copyUrl), { original: url, copy });
  installLightArtGuard();
  return copyUrl;
}

// A copy that failed to load is dropped for the rest of the session; the original takes its place.
function originalForBrokenLightArt(url: string): string | null {
  const entry = lightArtByUrl.get(absoluteUrl(url));
  if (!entry) return null;
  brokenLightArt.add(entry.copy);
  return entry.original;
}

function installLightArtGuard(): void {
  if (lightArtGuardInstalled || typeof document === "undefined") return;
  lightArtGuardInstalled = true;
  document.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const original = originalForBrokenLightArt(image.currentSrc || image.src);
    if (!original) return;
    // Capture phase: stops the image's own onError (e.g. the prologue's "signal lost" state) while the original loads instead.
    event.stopPropagation();
    image.src = original;
  }, true);
}

function lightArtLoads(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = globalThis.setTimeout(() => resolve(true), 8_000);
    image.onload = () => { globalThis.clearTimeout(timer); resolve(true); };
    image.onerror = () => { globalThis.clearTimeout(timer); resolve(false); };
    image.src = url;
  });
}

class ContentLoader {
  private bundle: GameContentBundle | null = null;
  private index: Part1ContentIndex | null = null;
  private reconciliationChapters: Chapter[] = [];
  private loadPromise: Promise<GameContentBundle> | null = null;
  private bootstrapController: AbortController | null = null;
  private chapterPromises = new Map<string, Promise<Chapter>>();
  private chapterControllers = new Map<string, AbortController>();
  private mediaControllers = new Set<AbortController>();
  private failedMedia = { image: new Set<string>(), audio: new Set<string>() };
  private lastFailedChapterId: Part1ChapterId | null = null;

  async loadAll(): Promise<GameContentBundle> {
    if (this.bundle) return this.bundle;
    if (this.loadPromise) return this.loadPromise;
    this.bootstrapController = new AbortController();
    this.loadPromise = this.loadBootstrapInternal(this.bootstrapController.signal);
    try {
      return await this.loadPromise;
    } finally {
      this.loadPromise = null;
      this.bootstrapController = null;
    }
  }

  private async loadBootstrapInternal(signal: AbortSignal): Promise<GameContentBundle> {
    const indexUrl = runtimeClosure.content_index.url;
    const indexText = await fetchPart1Text(indexUrl, signal);
    const index = parseJson<Part1ContentIndex>(indexText, indexUrl);
    this.assertIndex(index);
    assertPart1RuntimeClosure(runtimeClosure, {
      contentIndexUrl: indexUrl,
      contentIndexBytes: new TextEncoder().encode(indexText).byteLength,
      contentIndexSha256: await sha256Text(indexText),
      contentSchema: index.schema,
      sourceFullPackSha256: index.source_full_pack.sha256,
      mediaSchema: PART1_IMMUTABLE_MEDIA_INDEX_METADATA.schema,
      mediaSourceManifestSha256: PART1_IMMUTABLE_MEDIA_INDEX_METADATA.sourceManifestSha256,
      mediaObjectPrefix: PART1_IMMUTABLE_MEDIA_INDEX_METADATA.objectPrefix,
      mediaClosureSha256: PART1_IMMUTABLE_MEDIA_INDEX_METADATA.closureSha256,
      mediaFiles: PART1_IMMUTABLE_MEDIA_INDEX_METADATA.files,
      mediaBytes: PART1_IMMUTABLE_MEDIA_INDEX_METADATA.bytes,
    });
    const bootstrapText = await fetchPart1Text(index.bootstrap.url, signal, PART1_BOOTSTRAP_FETCH_TIMEOUT_MS);
    await validateDescriptor(bootstrapText, index.bootstrap);
    const bootstrap = parseJson<Part1Bootstrap>(bootstrapText, index.bootstrap.url);
    if (bootstrap.schema !== PART1_CONTENT_SCHEMA || Object.keys(bootstrap.chapters).join(",") !== "CH01") {
      throw new Error("part1_bootstrap_scope_mismatch");
    }
    this.index = index;
    this.reconciliationChapters = bootstrap.legacy_reconciliation_chapters ?? [];
    this.bundle = {
      chapters: { CH01: bootstrap.chapters.CH01 },
      items: bootstrap.items ?? {},
      uiFlows: { CH01: bootstrap.ui_flows.CH01 },
      registry: {
        npcs: bootstrap.npcs ?? {},
        enemies: bootstrap.enemies ?? {},
        stats: bootstrap.stats_registry ?? {},
        encounter_tables: bootstrap.encounter_tables ?? {},
        loot_tables: bootstrap.loot_tables ?? {},
      },
    };
    return this.bundle;
  }

  private assertIndex(index: Part1ContentIndex): void {
    if (index.schema !== PART1_CONTENT_SCHEMA) throw new Error("part1_content_index_schema_mismatch");
    if (index.chapter_order.join(",") !== PART1_CHAPTER_IDS.join(",")) throw new Error("part1_content_index_order_mismatch");
    if (index.bootstrap.url !== "/runtime-content/part1/bootstrap.json") throw new Error("part1_content_bootstrap_url_mismatch");
    const chapterKeys = Object.keys(index.chapters).sort();
    if (chapterKeys.join(",") !== "CH02,CH03,CH04,CH05") throw new Error("part1_content_chunk_scope_mismatch");
    for (const chapterId of chapterKeys) {
      const descriptor = index.chapters[chapterId];
      if (!isPart1ChapterId(chapterId) || descriptor.chapter_id !== chapterId || descriptor.url !== `/runtime-content/part1/chapters/${chapterId.toLowerCase()}.json`) {
        throw new Error(`part1_content_chunk_descriptor_mismatch:${chapterId}`);
      }
    }
    if (JSON.stringify(index).match(/CH(?:0[6-9]|1\d|20)/u)) throw new Error("part1_content_index_contains_p2_p4");
  }

  async ensureChapter(chapterId: string): Promise<Chapter> {
    if (!isPart1ChapterId(chapterId)) throw new Error(`part1_chapter_out_of_scope:${chapterId}`);
    await this.loadAll();
    const existing = this.getChapter(chapterId);
    if (existing) return existing;
    const pending = this.chapterPromises.get(chapterId);
    if (pending) return pending;
    const descriptor = this.index?.chapters[chapterId];
    if (!descriptor) throw new Error(`part1_chapter_descriptor_missing:${chapterId}`);
    const controller = new AbortController();
    this.chapterControllers.set(chapterId, controller);
    const promise = this.loadChapterChunk(chapterId, descriptor, controller.signal);
    this.chapterPromises.set(chapterId, promise);
    try {
      return await promise;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) this.lastFailedChapterId = chapterId;
      throw error;
    } finally {
      this.chapterPromises.delete(chapterId);
      this.chapterControllers.delete(chapterId);
    }
  }

  private async loadChapterChunk(chapterId: Part1ChapterId, descriptor: ContentDescriptor, signal: AbortSignal): Promise<Chapter> {
    const text = await fetchPart1Text(descriptor.url, signal);
    try {
      await validateDescriptor(text, descriptor);
    } catch (error) {
      // The mismatch used to be thrown into a caller that swallows it (the next-chapter button did nothing, no notice). Say it, then keep throwing.
      // The stale-release test reads the raw message (App.tsx); every other failure shows the plain line the network errors show.
      const raw = error instanceof Error ? error.message : String(error);
      emitPart1ResourceState({ kind: "content", status: "error", resourceId: descriptor.url, attempt: 0, maxAttempts: 0, message: /^part1_content_(bytes|sha256)_mismatch:/u.test(raw) ? raw : "다음 작전 기록을 불러오지 못했습니다." });
      throw error;
    }
    const chunk = parseJson<Part1ChapterChunk>(text, descriptor.url);
    if (chunk.schema !== PART1_CONTENT_SCHEMA || chunk.chapter_id !== chapterId || chunk.chapter?.chapter_id !== chapterId || chunk.ui_flow?.chapter_id !== chapterId) {
      throw new Error(`part1_chapter_chunk_identity_mismatch:${chapterId}`);
    }
    if (!this.bundle) throw new Error("part1_bootstrap_not_ready");
    this.bundle.chapters[chapterId] = chunk.chapter;
    this.bundle.uiFlows[chapterId] = chunk.ui_flow;
    this.lastFailedChapterId = null;
    return chunk.chapter;
  }

  getQuestReconciliationChapters(): Chapter[] {
    return this.reconciliationChapters;
  }

  getLoadedChapterIds(): string[] {
    return Object.keys(this.bundle?.chapters ?? {}).sort();
  }

  getChapter(id: string): Chapter | undefined { return this.bundle?.chapters[id]; }
  getUIFlow(chapterId: string): UIFlow | undefined { return this.bundle?.uiFlows[chapterId]; }
  getItem(id: string): Item | undefined { const itemId = normalizeKey(id); return itemId ? this.bundle?.items[itemId] : undefined; }
  getEnemy(id: string): Enemy | undefined { return this.bundle?.registry.enemies[id]; }
  getEncounter(id: string): Encounter | undefined { return this.bundle?.registry.encounter_tables[id]; }
  getLootTable(id: string): LootTable | undefined { const lootId = normalizeKey(id); return lootId ? this.bundle?.registry.loot_tables[lootId] : undefined; }
  getNpc(id: string): Record<string, unknown> | undefined { const npcId = normalizeKey(id); return npcId ? this.bundle?.registry.npcs[npcId] as Record<string, unknown> | undefined : undefined; }

  getPrimaryEnemy(enemyGroupId: string): { enemyId: string; enemy?: Enemy; encounter?: Encounter } {
    const encounter = this.getEncounter(enemyGroupId);
    const enemyId = encounter?.units?.[0]?.enemy_id ?? encounter?.enemies?.[0]?.enemy_id ?? enemyGroupId;
    return { enemyId, enemy: this.getEnemy(enemyId), encounter };
  }

  resolveImageUrl(chapterId: string | null | undefined, artKey: string | null | undefined, fallback?: string | null): string | null {
    return preferLightArt(this.resolveOriginalImageUrl(chapterId, artKey, fallback));
  }

  /** r264: the phone art strip's vertical focus; null for an event without re-connected art (no strip). */
  getEventArtStripFocus(eventId: string): number | null {
    const art = PART1_EVENT_ART[eventId];
    return art ? PART1_ART_STRIP_FOCUS[art] ?? 55 : null;
  }

  /** The one choice of an event's scene art, shared by the event screen and preloadEventMedia. */
  resolveEventImageUrl(chapterId: string | null | undefined, event: { event_id: string; presentation?: { art_key?: string | null } | null }, fallback?: string | null): string | null {
    return this.resolveImageUrl(chapterId, PART1_EVENT_ART[event.event_id] ?? event.presentation?.art_key, fallback);
  }

  private resolveOriginalImageUrl(chapterId: string | null | undefined, artKey: string | null | undefined, fallback?: string | null): string | null {
    const key = normalizeKey(artKey);
    if (!key) return fallback ? resolvePart1RuntimeAssetUrl(fallback) : null;
    if (key.startsWith("http://") || key.startsWith("https://")) return key;
    if (key.startsWith("/")) return resolvePart1RuntimeAssetUrl(key);
    return resolvePart1RuntimeArtUrl(chapterId, key) ?? (fallback ? resolvePart1RuntimeAssetUrl(fallback) : null);
  }

  async preloadEventMedia(chapterId: string, eventId: string): Promise<void> {
    const chapter = this.getChapter(chapterId);
    if (!chapter) return;
    const current = chapter.events.find((event) => event.event_id === eventId);
    if (!current) return;
    const controller = new AbortController();
    this.mediaControllers.add(controller);
    const eventIds = new Set([current.event_id, current.next_event_id, ...(current.choices ?? []).map((choice) => choice.next_event_id)].filter(Boolean));
    const events = chapter.events.filter((event) => eventIds.has(event.event_id));
    const images = new Set<string>();
    const audio = new Set<string>();
    for (const event of events) {
      const art = this.resolveEventImageUrl(chapterId, event);
      if (art) images.add(art);
      for (const npcId of event.npc_ids ?? []) {
        const portrait = this.resolveImageUrl(chapterId, `portrait_${npcId.replace(/^npc_/u, "")}`);
        if (portrait) images.add(portrait);
      }
      const bgm = resolvePart1BgmCue({ chapterId, musicKey: event.presentation?.music_key, eventType: event.event_type, screen: "event" });
      audio.add(resolvePart1RuntimeAssetUrl(bgm.src));
      const voice = approvedVoiceCueForEvent(event.event_id);
      if (voice) audio.add(resolvePart1RuntimeAssetUrl(voice.runtimePath));
      const lineVoices = orderLineCuesByScene(
        approvedVoiceCuesForEventLines(event.event_id),
        (event.text?.scene_blocks ?? []).map((block) => block.block_id),
      ).slice(0, 2);
      for (const lineVoice of lineVoices) audio.add(resolvePart1RuntimeAssetUrl(lineVoice.runtimePath));
    }
    this.failedMedia.image.clear();
    this.failedMedia.audio.clear();
    try {
      await Promise.allSettled([
        ...[...images].map(async (imageUrl) => {
          let url = imageUrl;
          if (lightArtByUrl.has(absoluteUrl(url))) {
            if (await lightArtLoads(url)) return;
            url = originalForBrokenLightArt(url) ?? url;
          }
          try { await preloadPart1Image(url, controller.signal); } catch (error) { if (!controller.signal.aborted) this.failedMedia.image.add(url); throw error; }
        }),
        ...[...audio].map(async (url) => { try { await preloadPart1Audio(url, controller.signal); } catch (error) { if (!controller.signal.aborted) this.failedMedia.audio.add(url); throw error; } }),
      ]);
    } finally {
      this.mediaControllers.delete(controller);
    }
  }

  async preloadChapterEntryMedia(chapterId: string): Promise<void> {
    const chapter = this.getChapter(chapterId);
    const firstEvent = chapter?.events.find((event) => event.event_type === "briefing") ?? chapter?.events[0];
    if (firstEvent) await this.preloadEventMedia(chapterId, firstEvent.event_id);
  }

  async retryLastFailure(kind: Part1ResourceKind): Promise<void> {
    if (kind === "content") {
      if (!this.lastFailedChapterId) throw new Error("part1_content_retry_target_missing");
      await this.ensureChapter(this.lastFailedChapterId);
      return;
    }
    const urls = [...this.failedMedia[kind]];
    if (urls.length === 0) return;
    const controller = new AbortController();
    this.mediaControllers.add(controller);
    const preload = kind === "image" ? preloadPart1Image : preloadPart1Audio;
    try {
      const results = await Promise.allSettled(urls.map((url) => preload(url, controller.signal)));
      urls.forEach((url, index) => { if (results[index].status === "fulfilled") this.failedMedia[kind].delete(url); });
    } finally {
      this.mediaControllers.delete(controller);
    }
  }

  cancelPending(reason = "navigation"): void {
    this.bootstrapController?.abort(reason);
    for (const controller of this.chapterControllers.values()) controller.abort(reason);
    for (const controller of this.mediaControllers) controller.abort(reason);
    this.mediaControllers.clear();
    this.chapterPromises.clear();
  }

  reportValidationFailure(kind: Part1ResourceKind, resourceId: string, error: unknown): void {
    emitPart1ResourceState({ kind, status: "error", resourceId, attempt: 0, maxAttempts: 0, message: error instanceof Error ? error.message : String(error) });
  }
}

export const contentLoader = new ContentLoader();
