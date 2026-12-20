const BASE = import.meta.env.BASE_URL;
const MUTE_KEY = "latte-run:muted:v1";
const FADE_MS = 1500;
const VOLUME = 0.45;

export type TrackName = "lobby" | "carefree";

const TRACKS: Record<TrackName, string> = {
  lobby: `${BASE}assets/music/lobby-time.mp3`,
  carefree: `${BASE}assets/music/carefree.mp3`,
};

let audio: HTMLAudioElement | null = null;
let fadeTimer: number | undefined;
let muted = readMuted();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(MUTE_KEY, value ? "1" : "0");
  } catch {
    // sin storage (iframe sandbox): el mute solo dura la sesión
  }
  if (!audio) return;
  if (value) {
    audio.pause();
  } else {
    void audio.play().catch(() => undefined);
  }
}

export function playTrack(name: TrackName): void {
  const src = TRACKS[name];
  if (audio && audio.dataset.track === name) {
    if (!muted && audio.paused) void audio.play().catch(() => undefined);
    return;
  }
  stopTrack();
  audio = new Audio(src);
  audio.dataset.track = name;
  audio.loop = true;
  audio.volume = 0;
  if (muted) return;
  void audio.play().catch(() => undefined);
  fade(audio, VOLUME);
}

export function stopTrack(): void {
  if (!audio) return;
  window.clearInterval(fadeTimer);
  audio.pause();
  audio = null;
}

function fade(el: HTMLAudioElement, target: number): void {
  window.clearInterval(fadeTimer);
  const steps = 30;
  const start = el.volume;
  let i = 0;
  fadeTimer = window.setInterval(() => {
    i += 1;
    el.volume = Math.max(0, Math.min(1, start + ((target - start) * i) / steps));
    if (i >= steps) window.clearInterval(fadeTimer);
  }, FADE_MS / steps);
}
