export type Part1ResourceKind = "content" | "image" | "audio";
export type Part1ResourceStatus = "idle" | "loading" | "ready" | "offline" | "error" | "cancelled";

export interface Part1ResourceStateDetail {
  kind: Part1ResourceKind;
  status: Part1ResourceStatus;
  resourceId: string;
  attempt: number;
  maxAttempts: number;
  message: string;
}

export const PART1_CONTENT_FETCH_POLICY = Object.freeze({ timeoutMs: 8_000, maxAttempts: 3, backoffMs: [0, 500, 1_500] as const });
export const PART1_BOOTSTRAP_FETCH_TIMEOUT_MS = 30_000;
export const PART1_IMAGE_PRELOAD_POLICY = Object.freeze({ timeoutMs: 5_000, maxAttempts: 2, backoffMs: [0, 750] as const });
export const PART1_AUDIO_PRELOAD_POLICY = Object.freeze({ timeoutMs: 6_000, maxAttempts: 2, backoffMs: [0, 750] as const });

export class Part1ResourceError extends Error {
  constructor(public readonly kind: Part1ResourceKind, public readonly resourceId: string, message: string) {
    super(message);
  }
}

export function emitPart1ResourceState(detail: Part1ResourceStateDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Part1ResourceStateDetail>("part1-resource-state", { detail }));
}

function abortError(): DOMException {
  return new DOMException("part1_resource_cancelled", "AbortError");
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const timer = globalThis.setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      globalThis.clearTimeout(timer);
      reject(abortError());
    }, { once: true });
  });
}

async function waitUntilOnline(signal?: AbortSignal): Promise<void> {
  if (typeof navigator === "undefined" || navigator.onLine) return;
  await new Promise<void>((resolve, reject) => {
    const online = () => { cleanup(); resolve(); };
    const aborted = () => { cleanup(); reject(abortError()); };
    const cleanup = () => {
      window.removeEventListener("online", online);
      signal?.removeEventListener("abort", aborted);
    };
    window.addEventListener("online", online, { once: true });
    signal?.addEventListener("abort", aborted, { once: true });
  });
}

function message(kind: Part1ResourceKind, status: Part1ResourceStatus): string {
  if (kind === "content") {
    if (status === "offline") return "네트워크가 끊겼습니다. 연결되면 작전 기록을 다시 확인합니다.";
    if (status === "error") return "다음 작전 기록을 불러오지 못했습니다.";
    return "작전 기록을 연결하고 있습니다.";
  }
  if (kind === "image") {
    if (status === "offline") return "오프라인이라 장면 이미지를 받을 수 없습니다.";
    if (status === "error") return "장면 이미지 연결에 실패했습니다. 대체 화면으로 계속합니다.";
    return "현재 장면 이미지를 준비하고 있습니다.";
  }
  if (status === "offline") return "오프라인이라 음성·배경음을 받을 수 없습니다.";
  if (status === "error") return "음성·배경음 연결에 실패했습니다. 무음으로 계속할 수 있습니다.";
  return "현재 장면의 음성·배경음을 준비하고 있습니다.";
}

export async function fetchPart1Text(resourceId: string, signal?: AbortSignal, timeoutMs: number = PART1_CONTENT_FETCH_POLICY.timeoutMs): Promise<string> {
  const policy = { ...PART1_CONTENT_FETCH_POLICY, timeoutMs };
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= policy.maxAttempts; attempt += 1) {
    if (signal?.aborted) throw abortError();
    if (typeof window !== "undefined" && typeof navigator !== "undefined" && !navigator.onLine) {
      emitPart1ResourceState({ kind: "content", status: "offline", resourceId, attempt, maxAttempts: policy.maxAttempts, message: message("content", "offline") });
      await waitUntilOnline(signal);
    }
    if (policy.backoffMs[attempt - 1] > 0) await wait(policy.backoffMs[attempt - 1], signal);
    emitPart1ResourceState({ kind: "content", status: "loading", resourceId, attempt, maxAttempts: policy.maxAttempts, message: message("content", "loading") });
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = globalThis.setTimeout(() => controller.abort(), policy.timeoutMs);
    try {
      const response = await fetch(resourceId, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(`http_${response.status}`);
      const text = await response.text();
      emitPart1ResourceState({ kind: "content", status: "ready", resourceId, attempt, maxAttempts: policy.maxAttempts, message: "작전 기록 연결이 끝났습니다." });
      return text;
    } catch (error) {
      if (signal?.aborted) {
        emitPart1ResourceState({ kind: "content", status: "cancelled", resourceId, attempt, maxAttempts: policy.maxAttempts, message: "작전 기록 연결을 취소했습니다." });
        throw abortError();
      }
      lastError = error;
    } finally {
      globalThis.clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
  emitPart1ResourceState({ kind: "content", status: "error", resourceId, attempt: policy.maxAttempts, maxAttempts: policy.maxAttempts, message: message("content", "error") });
  throw new Part1ResourceError("content", resourceId, lastError instanceof Error ? lastError.message : String(lastError));
}

async function preloadElement(kind: "image" | "audio", resourceId: string, signal?: AbortSignal): Promise<void> {
  const policy = kind === "image" ? PART1_IMAGE_PRELOAD_POLICY : PART1_AUDIO_PRELOAD_POLICY;
  if (typeof window === "undefined") return;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= policy.maxAttempts; attempt += 1) {
    if (signal?.aborted) throw abortError();
    const resolvedAudioUrl = kind === "audio" ? new URL(resourceId, window.location.href) : null;
    if (resolvedAudioUrl?.origin === window.location.origin) return;
    if (typeof window !== "undefined" && typeof navigator !== "undefined" && !navigator.onLine) {
      emitPart1ResourceState({ kind, status: "offline", resourceId, attempt, maxAttempts: policy.maxAttempts, message: message(kind, "offline") });
      await waitUntilOnline(signal);
    }
    if (policy.backoffMs[attempt - 1] > 0) await wait(policy.backoffMs[attempt - 1], signal);
    emitPart1ResourceState({ kind, status: "loading", resourceId, attempt, maxAttempts: policy.maxAttempts, message: message(kind, "loading") });
    try {
      if (kind === "audio") {
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal?.addEventListener("abort", abort, { once: true });
        const timer = globalThis.setTimeout(() => controller.abort(), policy.timeoutMs);
        try {
          const rangeResponse = await fetch(resolvedAudioUrl!.href, { method: "GET", signal: controller.signal, cache: "force-cache", headers: { Range: "bytes=0-65535" } });
          if (rangeResponse.status !== 206) throw new Error(`audio_range_status_${rangeResponse.status}`);
          const rangeBytes = await rangeResponse.arrayBuffer();
          if (rangeBytes.byteLength <= 0 || rangeBytes.byteLength > 65_536) throw new Error("audio_range_length_invalid");
        } finally {
          globalThis.clearTimeout(timer);
          signal?.removeEventListener("abort", abort);
        }
      } else {
        await new Promise<void>((resolve, reject) => {
          const image = new Image();
          const timer = globalThis.setTimeout(() => finish(new Error("image_timeout")), policy.timeoutMs);
          const aborted = () => finish(abortError());
          const finish = (error?: unknown) => {
            globalThis.clearTimeout(timer);
            signal?.removeEventListener("abort", aborted);
            image.onload = null;
            image.onerror = null;
            error ? reject(error) : resolve();
          };
          signal?.addEventListener("abort", aborted, { once: true });
          image.onerror = () => finish(new Error("image_load_failed"));
          image.onload = () => finish();
          image.src = resourceId;
        });
      }
      emitPart1ResourceState({ kind, status: "ready", resourceId, attempt, maxAttempts: policy.maxAttempts, message: `${kind === "image" ? "장면 이미지" : "음성·배경음"} 연결이 끝났습니다.` });
      return;
    } catch (error) {
      if (signal?.aborted) {
        emitPart1ResourceState({ kind, status: "cancelled", resourceId, attempt, maxAttempts: policy.maxAttempts, message: `${kind === "image" ? "이미지" : "오디오"} 연결을 취소했습니다.` });
        throw abortError();
      }
      lastError = error;
    }
  }
  // r295: a picture still on its way after both waits is slow, not failed (400 kbps: a 211 KB background takes 24 s and the scene draws it as it arrives). A broken one fails at once through onerror.
  const onlySlow = lastError instanceof Error && lastError.message === "image_timeout";
  if (!onlySlow) emitPart1ResourceState({ kind, status: "error", resourceId, attempt: policy.maxAttempts, maxAttempts: policy.maxAttempts, message: message(kind, "error") });
  throw new Part1ResourceError(kind, resourceId, lastError instanceof Error ? lastError.message : String(lastError));
}

export const preloadPart1Image = (resourceId: string, signal?: AbortSignal) => preloadElement("image", resourceId, signal);
export const preloadPart1Audio = (resourceId: string, signal?: AbortSignal) => preloadElement("audio", resourceId, signal);

export async function sha256Text(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
