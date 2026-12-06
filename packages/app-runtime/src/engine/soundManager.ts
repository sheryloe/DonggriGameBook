import {
  isRuntimeAudioBindingPlayable,
  resolveRuntimeAudioCues,
  type RuntimeAudioResolverContext,
  type RuntimeAudioChannel,
  type RuntimeBgmBinding,
  type RuntimeSfxBinding,
  type RuntimeVoiceBinding,
  type RuntimeAudioManifest,
  type RuntimeAudioPartId,
} from "../audio/runtimeAudioManifest";

export type RuntimeAudioMix = Record<RuntimeAudioChannel, number>;
export type RuntimeAudioAssetState =
  | "idle"
  | "checking"
  | "ready"
  | "unavailable"
  | "missing"
  | "blocked"
  | "error";
export type RuntimeAudioLifecycle = "active" | "hidden" | "resume-required";

export type RuntimeAudioSnapshot = {
  configured: boolean;
  enabled: boolean;
  unlocked: boolean;
  lifecycle: RuntimeAudioLifecycle;
  partId: RuntimeAudioPartId | null;
  cueId: string | null;
  mix: RuntimeAudioMix;
  assetState: Record<RuntimeAudioChannel, RuntimeAudioAssetState>;
  lastError: string | null;
};

type SceneState = {
  chapterId: string;
  eventId: string | null;
  resolutionKey: string;
};

const DEFAULT_MIX: RuntimeAudioMix = { bgm: 0.42, sfx: 0.62, voice: 0.85 };
const STATE_EVENT = "donggrol-runtime-audio-state";
const RETRYABLE_AUDIO_STATES = new Set<RuntimeAudioAssetState>([
  "blocked",
  "error",
  "missing",
]);

function clamp(value: unknown, fallback: number): number {
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? Math.max(0, Math.min(1, numeric))
    : fallback;
}

function cloneSnapshot(snapshot: RuntimeAudioSnapshot): RuntimeAudioSnapshot {
  return {
    ...snapshot,
    mix: { ...snapshot.mix },
    assetState: { ...snapshot.assetState },
  };
}

type RuntimeAudioBinding =
  RuntimeBgmBinding | RuntimeSfxBinding | RuntimeVoiceBinding;

export class SoundManager {
  private manifest: RuntimeAudioManifest | null = null;
  private bgmBinding: RuntimeBgmBinding | null = null;
  private sfxBinding: RuntimeSfxBinding | null = null;
  private voiceBinding: RuntimeVoiceBinding | null = null;
  private scene: SceneState | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private voiceAudio: HTMLAudioElement | null = null;
  private sfxAudio: HTMLAudioElement | null = null;
  private audioContext: AudioContext | null = null;
  private listeners = new Set<(snapshot: RuntimeAudioSnapshot) => void>();
  private probeCache = new Map<string, Promise<RuntimeAudioAssetState>>();
  private playedSceneChannels = new Set<RuntimeAudioChannel>();
  private animationFrames = new Set<number>();
  private lifecycleCleanup: (() => void) | null = null;
  private snapshot: RuntimeAudioSnapshot = {
    configured: false,
    enabled: false,
    unlocked: false,
    lifecycle: "active",
    partId: null,
    cueId: null,
    mix: { ...DEFAULT_MIX },
    assetState: { bgm: "idle", sfx: "idle", voice: "idle" },
    lastError: null,
  };

  public subscribe(
    listener: (snapshot: RuntimeAudioSnapshot) => void,
  ): () => void {
    this.listeners.add(listener);
    listener(cloneSnapshot(this.snapshot));
    return () => this.listeners.delete(listener);
  }

  public getSnapshot(): RuntimeAudioSnapshot {
    return cloneSnapshot(this.snapshot);
  }

  public configure(
    partId: RuntimeAudioPartId,
    manifest: RuntimeAudioManifest,
  ): void {
    if (this.snapshot.partId !== partId) this.stopAll();
    this.manifest = manifest;
    const preferences = this.readPreferences(partId);
    this.snapshot = {
      ...this.snapshot,
      configured: true,
      enabled: preferences.enabled,
      unlocked: false,
      lifecycle: preferences.enabled ? "resume-required" : "active",
      partId,
      mix: preferences.mix,
      lastError: null,
    };
    this.installLifecycleHandlers();
    this.emit();
  }

  public syncScene(
    chapterId: string,
    eventId: string | null,
    context: RuntimeAudioResolverContext = {},
  ): void {
    if (!this.manifest || !this.snapshot.partId) return;
    const selectedVoiceAnchor = String(
      context.state?.["p4.ending_voice_anchor"] ?? "none",
    );
    const selectedEndingAudioKey = String(
      context.state?.["p4.ending_audio_key"] ?? "none",
    );
    const resolutionKey = `${chapterId}:${eventId ?? "none"}:${selectedEndingAudioKey}:${selectedVoiceAnchor}:${context.interactionNpcId ?? "none"}`;
    const nextSceneKey = resolutionKey;
    const previousSceneKey = this.scene?.resolutionKey ?? null;
    if (nextSceneKey !== previousSceneKey) this.playedSceneChannels.clear();
    this.scene = { chapterId, eventId, resolutionKey };

    const { bgmBinding, sfxBinding, voiceBinding } = resolveRuntimeAudioCues(
      this.manifest,
      this.snapshot.partId,
      chapterId,
      eventId,
      context,
    );
    const bgmChanged =
      this.bgmBinding?.asset_id !== bgmBinding?.asset_id ||
      this.bgmBinding?.runtime_path !== bgmBinding?.runtime_path ||
      isRuntimeAudioBindingPlayable("bgm", this.bgmBinding) !==
        isRuntimeAudioBindingPlayable("bgm", bgmBinding);
    this.bgmBinding = bgmBinding;
    this.sfxBinding = sfxBinding;
    this.voiceBinding = voiceBinding;
    this.snapshot.cueId = bgmBinding?.cue_id ?? null;

    if (bgmChanged) this.prepareBgm(bgmBinding);
    this.prepareAssetStates(bgmBinding, sfxBinding, voiceBinding);
    if (this.canPlay()) {
      void this.playCurrentBgm();
      this.playSceneOneShots();
    }
    this.emit();
  }

  public syncNpcRegistryInteraction(chapterId: string, npcId: string): void {
    this.syncScene(chapterId, null, { interactionNpcId: npcId });
  }

  public async toggleFromUserGesture(): Promise<void> {
    if (this.snapshot.lastError) {
      await this.retryFromUserGesture();
      return;
    }
    if (
      this.snapshot.enabled &&
      this.snapshot.unlocked &&
      this.snapshot.lifecycle === "active"
    ) {
      this.disable();
      return;
    }
    await this.enableFromUserGesture();
  }

  private async retryFromUserGesture(): Promise<void> {
    for (const binding of [
      this.bgmBinding,
      this.sfxBinding,
      this.voiceBinding,
    ]) {
      if (binding) this.probeCache.delete(binding.runtime_path);
    }
    this.playedSceneChannels.clear();
    if (this.bgmBinding) this.prepareBgm(this.bgmBinding);
    this.prepareAssetStates(
      this.bgmBinding,
      this.sfxBinding,
      this.voiceBinding,
    );
    await this.enableFromUserGesture();
  }

  public setMix(channel: RuntimeAudioChannel, value: number): void {
    this.snapshot.mix[channel] = clamp(value, DEFAULT_MIX[channel]);
    this.applyVolumes();
    this.persistPreferences();
    this.emit();
  }

  public shutdown(): void {
    this.stopAll();
    this.lifecycleCleanup?.();
    this.lifecycleCleanup = null;
    this.snapshot.unlocked = false;
    if (this.snapshot.enabled) this.snapshot.lifecycle = "resume-required";
    this.emit();
  }

  private readPreferences(partId: RuntimeAudioPartId): {
    enabled: boolean;
    mix: RuntimeAudioMix;
  } {
    if (typeof window === "undefined")
      return { enabled: false, mix: { ...DEFAULT_MIX } };
    try {
      const value = JSON.parse(
        window.localStorage.getItem(this.storageKey(partId)) ?? "null",
      ) as {
        enabled?: unknown;
        mix?: Partial<RuntimeAudioMix>;
      } | null;
      return {
        enabled: value?.enabled === true,
        mix: {
          bgm: clamp(value?.mix?.bgm, DEFAULT_MIX.bgm),
          sfx: clamp(value?.mix?.sfx, DEFAULT_MIX.sfx),
          voice: clamp(value?.mix?.voice, DEFAULT_MIX.voice),
        },
      };
    } catch {
      return { enabled: false, mix: { ...DEFAULT_MIX } };
    }
  }

  private storageKey(partId: RuntimeAudioPartId): string {
    return `donggrol:${partId.toLowerCase()}:runtime-audio-v1`;
  }

  private persistPreferences(): void {
    if (typeof window === "undefined" || !this.snapshot.partId) return;
    window.localStorage.setItem(
      this.storageKey(this.snapshot.partId),
      JSON.stringify({
        enabled: this.snapshot.enabled,
        mix: this.snapshot.mix,
      }),
    );
  }

  private async enableFromUserGesture(): Promise<void> {
    this.snapshot.enabled = true;
    this.snapshot.unlocked = true;
    this.snapshot.lifecycle = "active";
    this.snapshot.lastError = null;
    this.persistPreferences();
    this.emit();

    const playPromise = this.playCurrentBgm();
    try {
      const AudioContextConstructor = window.AudioContext;
      this.audioContext ??= AudioContextConstructor
        ? new AudioContextConstructor()
        : null;
      if (this.audioContext?.state === "suspended")
        await this.audioContext.resume();
      await playPromise;
      this.playSceneOneShots();
    } catch (error) {
      this.snapshot.lastError =
        error instanceof Error ? error.name : "audio_unlock_failed";
      this.emit();
    }
  }

  private disable(): void {
    this.snapshot.enabled = false;
    this.snapshot.unlocked = false;
    this.snapshot.lifecycle = "active";
    this.stopAll();
    this.persistPreferences();
    this.emit();
  }

  private canPlay(): boolean {
    return (
      this.snapshot.enabled &&
      this.snapshot.unlocked &&
      this.snapshot.lifecycle === "active"
    );
  }

  private prepareBgm(binding: RuntimeBgmBinding | null): void {
    const previous = this.bgmAudio;
    this.bgmAudio = null;
    if (previous)
      this.fade(previous, previous.volume, 0, 260, () => previous.pause());
    if (
      !binding ||
      !isRuntimeAudioBindingPlayable("bgm", binding) ||
      typeof Audio === "undefined"
    )
      return;
    const audio = new Audio(binding.runtime_path);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0;
    audio.addEventListener("canplay", () => {
      if (
        this.bgmAudio === audio &&
        isRuntimeAudioBindingPlayable("bgm", this.bgmBinding)
      ) {
        this.setAssetState("bgm", "ready");
      }
    });
    audio.addEventListener("error", () => {
      if (this.bgmAudio === audio) this.setAssetState("bgm", "missing");
    });
    this.bgmAudio = audio;
    audio.load();
  }

  private prepareAssetStates(
    bgmBinding: RuntimeBgmBinding | null,
    sfxBinding: RuntimeSfxBinding | null,
    voiceBinding: RuntimeVoiceBinding | null,
  ): void {
    const pairs: Array<[RuntimeAudioChannel, RuntimeAudioBinding | null]> = [
      ["bgm", bgmBinding],
      ["sfx", sfxBinding],
      ["voice", voiceBinding],
    ];
    for (const [channel, binding] of pairs) {
      if (!binding) {
        this.setAssetState(channel, "idle", false);
        continue;
      }
      if (!isRuntimeAudioBindingPlayable(channel, binding)) {
        this.setAssetState(channel, "unavailable", false);
        continue;
      }
      this.setAssetState(channel, "checking", false);
      void this.probeAsset(binding.runtime_path).then((state) => {
        if (this.currentBinding(channel)?.asset_id !== binding.asset_id) return;
        this.setAssetState(channel, state);
        if (state === "ready" && this.canPlay()) {
          if (channel === "bgm") void this.playCurrentBgm();
          else this.playSceneOneShots();
        }
      });
    }
  }

  private currentBinding(
    channel: RuntimeAudioChannel,
  ): RuntimeAudioBinding | null {
    if (channel === "bgm") return this.bgmBinding;
    if (channel === "sfx") return this.sfxBinding;
    return this.voiceBinding;
  }

  private probeAsset(url: string): Promise<RuntimeAudioAssetState> {
    const cached = this.probeCache.get(url);
    if (cached) return cached;
    const probe = fetch(url, { method: "HEAD", cache: "no-store" })
      .then((response) =>
        response.ok &&
        String(response.headers.get("content-type") ?? "").startsWith("audio/")
          ? "ready"
          : "missing",
      )
      .catch(() => "error") as Promise<RuntimeAudioAssetState>;
    this.probeCache.set(url, probe);
    return probe;
  }

  private async playCurrentBgm(): Promise<void> {
    if (
      !this.canPlay() ||
      !this.bgmAudio ||
      this.snapshot.assetState.bgm !== "ready" ||
      !isRuntimeAudioBindingPlayable("bgm", this.bgmBinding)
    )
      return;
    try {
      await this.bgmAudio.play();
      this.setAssetState("bgm", "ready", false);
      const target =
        this.snapshot.mix.bgm *
        (this.voiceAudio && !this.voiceAudio.paused ? 0.34 : 1);
      this.fade(this.bgmAudio, this.bgmAudio.volume, target, 420);
    } catch (error) {
      const state =
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "blocked"
          : "error";
      this.setAssetState("bgm", state);
    }
  }

  private playSceneOneShots(): void {
    if (!this.canPlay()) return;
    if (
      this.sfxBinding &&
      isRuntimeAudioBindingPlayable("sfx", this.sfxBinding) &&
      this.snapshot.assetState.sfx === "ready" &&
      !this.playedSceneChannels.has("sfx")
    ) {
      this.playedSceneChannels.add("sfx");
      this.sfxAudio?.pause();
      this.sfxAudio = this.playOneShot(
        "sfx",
        this.sfxBinding.runtime_path,
        this.snapshot.mix.sfx,
      );
    }
    if (
      this.voiceBinding &&
      isRuntimeAudioBindingPlayable("voice", this.voiceBinding) &&
      this.snapshot.assetState.voice === "ready" &&
      !this.playedSceneChannels.has("voice")
    ) {
      this.playedSceneChannels.add("voice");
      this.voiceAudio?.pause();
      this.voiceAudio = this.playOneShot(
        "voice",
        this.voiceBinding.runtime_path,
        this.snapshot.mix.voice,
      );
      if (this.voiceAudio) {
        this.applyVolumes();
        this.voiceAudio.addEventListener(
          "ended",
          () => {
            this.voiceAudio = null;
            this.applyVolumes();
          },
          { once: true },
        );
      }
    }
  }

  private playOneShot(
    channel: "sfx" | "voice",
    url: string,
    volume: number,
  ): HTMLAudioElement | null {
    if (typeof Audio === "undefined") return null;
    const audio = new Audio(url);
    audio.preload = "auto";
    audio.volume = volume;
    audio.addEventListener(
      "error",
      () => this.setAssetState(channel, "missing"),
      { once: true },
    );
    void audio.play().catch((error) => {
      this.playedSceneChannels.delete(channel);
      this.setAssetState(
        channel,
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "blocked"
          : "error",
      );
    });
    return audio;
  }

  private applyVolumes(): void {
    if (this.bgmAudio) {
      const ducked = this.voiceAudio && !this.voiceAudio.paused ? 0.34 : 1;
      this.fade(
        this.bgmAudio,
        this.bgmAudio.volume,
        this.snapshot.mix.bgm * ducked,
        180,
      );
    }
    if (this.sfxAudio) this.sfxAudio.volume = this.snapshot.mix.sfx;
    if (this.voiceAudio) this.voiceAudio.volume = this.snapshot.mix.voice;
  }

  private fade(
    audio: HTMLAudioElement,
    from: number,
    to: number,
    durationMs: number,
    done?: () => void,
  ): void {
    if (typeof window === "undefined" || durationMs <= 0) {
      audio.volume = clamp(to, 0);
      done?.();
      return;
    }
    const startedAt = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      this.animationFrames.delete(frame);
      const progress = Math.min(1, (now - startedAt) / durationMs);
      audio.volume = clamp(from + (to - from) * progress, to);
      if (progress < 1) {
        frame = window.requestAnimationFrame(animate);
        this.animationFrames.add(frame);
      } else {
        done?.();
      }
    };
    frame = window.requestAnimationFrame(animate);
    this.animationFrames.add(frame);
  }

  private installLifecycleHandlers(): void {
    if (
      typeof window === "undefined" ||
      typeof document === "undefined" ||
      this.lifecycleCleanup
    )
      return;
    const pause = () => {
      if (!this.snapshot.enabled) return;
      this.pauseForLifecycle("hidden");
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") pause();
      else if (this.snapshot.enabled) this.requireResume();
    };
    const pageShow = () => {
      if (this.snapshot.enabled) this.requireResume();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", pageShow);
    this.lifecycleCleanup = () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", pageShow);
    };
  }

  private pauseForLifecycle(lifecycle: RuntimeAudioLifecycle): void {
    this.bgmAudio?.pause();
    this.voiceAudio?.pause();
    this.sfxAudio?.pause();
    this.snapshot.unlocked = false;
    this.snapshot.lifecycle = lifecycle;
    this.emit();
  }

  private requireResume(): void {
    this.snapshot.unlocked = false;
    this.snapshot.lifecycle = "resume-required";
    this.emit();
  }

  private stopAll(): void {
    this.bgmAudio?.pause();
    this.voiceAudio?.pause();
    this.sfxAudio?.pause();
    this.bgmAudio = null;
    this.voiceAudio = null;
    this.sfxAudio = null;
    for (const frame of this.animationFrames)
      window.cancelAnimationFrame(frame);
    this.animationFrames.clear();
  }

  private setAssetState(
    channel: RuntimeAudioChannel,
    state: RuntimeAudioAssetState,
    emit = true,
  ): void {
    const stateChanged = this.snapshot.assetState[channel] !== state;
    if (stateChanged) this.snapshot.assetState[channel] = state;
    const failedAsset = Object.entries(this.snapshot.assetState).find(
      ([, assetState]) => RETRYABLE_AUDIO_STATES.has(assetState),
    );
    const nextAssetError = failedAsset
      ? `asset:${failedAsset[0]}:${failedAsset[1]}`
      : null;
    const errorChanged =
      nextAssetError !== null || this.snapshot.lastError?.startsWith("asset:")
        ? this.snapshot.lastError !== nextAssetError
        : false;
    if (errorChanged) this.snapshot.lastError = nextAssetError;
    if (emit && (stateChanged || errorChanged)) this.emit();
  }

  private emit(): void {
    const snapshot = cloneSnapshot(this.snapshot);
    for (const listener of this.listeners) listener(snapshot);
    if (typeof window !== "undefined") {
      const debugWindow = window as Window & {
        __donggrolRuntimeAudio?: RuntimeAudioSnapshot;
      };
      debugWindow.__donggrolRuntimeAudio = snapshot;
      window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: snapshot }));
    }
  }
}

export const sound = new SoundManager();
