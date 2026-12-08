import { useEffect, useState } from "react";
import {
  loadRuntimeAudioManifest,
  type RuntimeAudioChannel,
  type RuntimeAudioPartId,
} from "../audio/runtimeAudioManifest";
import { sound, type RuntimeAudioSnapshot } from "../engine/soundManager";

type RuntimeAudioControllerProps = {
  partId: RuntimeAudioPartId;
  chapterId: string;
  eventId: string | null;
  runtimeState?: Readonly<Record<string, unknown>>;
  interactionNpcId?: string | null;
};

const CHANNEL_LABELS: Array<[RuntimeAudioChannel, string]> = [
  ["bgm", "BGM"],
  ["sfx", "효과"],
  ["voice", "음성"],
];

function buttonLabel(snapshot: RuntimeAudioSnapshot): string {
  if (!snapshot.enabled) return "소리 켜기";
  if (!snapshot.unlocked || snapshot.lifecycle === "resume-required")
    return "소리 재개";
  return "소리 끄기";
}

export function RuntimeAudioController({
  partId,
  chapterId,
  eventId,
  runtimeState,
  interactionNpcId = null,
}: RuntimeAudioControllerProps) {
  const [snapshot, setSnapshot] = useState<RuntimeAudioSnapshot>(() =>
    sound.getSnapshot(),
  );
  const [manifestReady, setManifestReady] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);

  useEffect(() => sound.subscribe(setSnapshot), []);

  useEffect(() => {
    let active = true;
    void loadRuntimeAudioManifest()
      .then((manifest) => {
        if (!active) return;
        sound.configure(partId, manifest);
        sound.syncScene(chapterId, eventId, {
          state: runtimeState,
          interactionNpcId,
        });
        setManifestReady(true);
      })
      .catch(() => {
        if (active) setManifestReady(false);
      });
    return () => {
      active = false;
      sound.shutdown();
    };
  }, [partId]);

  useEffect(() => {
    if (manifestReady)
      sound.syncScene(chapterId, eventId, {
        state: runtimeState,
        interactionNpcId,
      });
  }, [chapterId, eventId, interactionNpcId, manifestReady, runtimeState]);

  if (!manifestReady) return null;

  const hasCurrentAsset = Object.values(snapshot.assetState).some(
    (state) => state === "ready" || state === "checking",
  );
  const hasRetryableAsset =
    hasCurrentAsset ||
    Object.values(snapshot.assetState).some(
      (state) =>
        state === "blocked" || state === "error" || state === "missing",
    );
  const recoveryMessage =
    snapshot.lifecycle === "resume-required"
      ? "앱 복귀 뒤 소리가 멈췄습니다. 현장 음향을 다시 연결해 주세요."
      : snapshot.lastError
        ? "현장 음향을 재생하지 못했습니다. 오디오를 다시 시도해 주세요."
        : null;
  return (
    <div
      className="runtime-audio-controller"
      data-audio-enabled={snapshot.enabled}
      data-audio-unlocked={snapshot.unlocked}
      data-audio-lifecycle={snapshot.lifecycle}
      data-audio-cue={snapshot.cueId ?? "none"}
      data-audio-bgm-state={snapshot.assetState.bgm}
      data-audio-sfx-state={snapshot.assetState.sfx}
      data-audio-voice-state={snapshot.assetState.voice}
    >
      <div className="runtime-audio-toolbar">
        <button
          type="button"
          className="ghost-button runtime-audio-toggle"
          onClick={() => void sound.toggleFromUserGesture()}
          disabled={!hasCurrentAsset}
          aria-pressed={snapshot.enabled && snapshot.unlocked}
        >
          {hasCurrentAsset ? buttonLabel(snapshot) : "오디오 준비 중"}
        </button>
        <button
          type="button"
          className="ghost-button runtime-audio-mixer-toggle"
          aria-expanded={mixerOpen}
          aria-controls="runtime-audio-mixer"
          onClick={() => setMixerOpen((open) => !open)}
        >
          믹서
        </button>
      </div>
      {mixerOpen ? (
        <div
          id="runtime-audio-mixer"
          className="runtime-audio-mixer"
          aria-label="오디오 믹서"
        >
          {CHANNEL_LABELS.map(([channel, label]) => (
            <label key={channel} className="runtime-audio-row">
              <span>{label}</span>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={Math.round(snapshot.mix[channel] * 100)}
                onChange={(event) =>
                  sound.setMix(channel, Number(event.target.value) / 100)
                }
              />
              <output>{Math.round(snapshot.mix[channel] * 100)}</output>
            </label>
          ))}
        </div>
      ) : null}
      {recoveryMessage ? (
        <div
          className="runtime-audio-recovery"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          data-runtime-audio-recovery="visible"
        >
          <span>{recoveryMessage}</span>
          <button
            type="button"
            className="ghost-button runtime-audio-retry"
            onClick={() => void sound.toggleFromUserGesture()}
            disabled={!hasRetryableAsset}
          >
            소리 다시 연결
          </button>
        </div>
      ) : null}
    </div>
  );
}
