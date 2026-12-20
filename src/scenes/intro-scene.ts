import { GAME_TITLE, GAME_SUBTITLE } from "../shared/constants";
import { createIntroScene, type IntroScene } from "../render/intro-scene";
import { isMuted, playTrack, setMuted } from "../services/audio/music";

export interface IntroSceneOptions {
  onContinue: () => void;
  ctaLabel?: string;
  note?: string;
}

export interface IntroFrameOptions {
  compact?: boolean;
}

const BEAN_ICON = `
<svg class="intro-logo__mark" viewBox="0 0 64 64" aria-hidden="true">
  <path d="M14 26h28v12a14 14 0 0 1-28 0z" fill="#f6f0e6"/>
  <path d="M42 30h4a6 6 0 0 1 0 12h-4" fill="none" stroke="#f6f0e6" stroke-width="4"/>
  <path d="M24 14c-3 4 3 6 0 10M32 14c-3 4 3 6 0 10" stroke="#d97745" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;

export function renderIntro(container: HTMLElement, options: IntroSceneOptions): void {
  const ctaLabel = options.ctaLabel ?? "Empezar turno";
  const note = options.note ?? 'Tip: sonreí. El cliente "está en un proceso".';
  const dispose = mountIntroFrame(container, `
    <div class="intro__main">
      <p class="intro__copy">${escapeHtml(note)}</p>
      <div class="intro__actions">
        <button id="btn-start" type="button" class="intro__cta">${escapeHtml(ctaLabel)}</button>
      </div>
    </div>
  `);

  const btnStart = container.querySelector<HTMLButtonElement>("#btn-start");
  btnStart?.addEventListener("click", () => {
    dispose();
    options.onContinue();
  }, { once: true });
  btnStart?.focus();
}

export function mountIntroFrame(container: HTMLElement, content: string, options: IntroFrameOptions = {}): () => void {
  container.innerHTML = `
    <section class="intro${options.compact ? " intro--compact" : ""}" aria-labelledby="intro-title">
      <div class="intro__logo">
        ${BEAN_ICON}
        <h1 id="intro-title" class="intro-logo__title">${GAME_TITLE}</h1>
        <p class="intro-logo__subtitle">${GAME_SUBTITLE}</p>
      </div>
      ${content}
      <footer class="intro__footer">
        <p class="intro__credits">Música: Kevin MacLeod (incompetech.com, CC BY 4.0) · 3D y HDRI: Poly Haven (CC0)</p>
        <div class="intro__footer-actions">
          <button id="btn-music" type="button" class="secondary intro__music" aria-pressed="${!isMuted()}">${isMuted() ? "♪ Música: off" : "♪ Música: on"}</button>
          <a class="intro__brand" href="https://www.blackbull-studios.com/" target="_blank" rel="noopener noreferrer" aria-label="BlackBull Studios, sitio web oficial">
            <img src="https://www.blackbull-studios.com/_next/image?url=%2F_next%2Fstatic%2Fimmutable%2Fmedia%2Fmark.05wpberms0iin.png&w=128&q=75" alt="" />
            <span><strong>BlackBull Studios</strong><small>www.blackbull-studios.com</small></span>
          </a>
        </div>
      </footer>
    </section>
  `;

  const intro = container.querySelector<HTMLElement>(".intro");
  const btnMusic = container.querySelector<HTMLButtonElement>("#btn-music");
  const gameRoot = document.getElementById("game-root");
  let scene: IntroScene | null = null;
  let active = true;
  let started = false;
  let observer: MutationObserver | null = null;

  const startMusic = () => {
    if (started) return;
    started = true;
    playTrack("lobby");
  };
  const dispose = () => {
    if (!active) return;
    active = false;
    observer?.disconnect();
    window.removeEventListener("pointerdown", startMusic);
    scene?.dispose();
    scene = null;
  };

  if (gameRoot) {
    void createIntroScene(gameRoot)
      .then((loadedScene) => {
        if (!active) loadedScene.dispose();
        else scene = loadedScene;
      })
      .catch((err) => {
        console.warn("La escena 3D de la intro no cargó, sigo con fondo plano:", err);
        intro?.classList.add("intro--fallback");
      });
  } else {
    intro?.classList.add("intro--fallback");
  }

  window.addEventListener("pointerdown", startMusic, { once: true });
  btnMusic?.addEventListener("click", () => {
    const next = !isMuted();
    setMuted(next);
    startMusic();
    btnMusic.textContent = next ? "♪ Música: off" : "♪ Música: on";
    btnMusic.setAttribute("aria-pressed", String(!next));
  });

  observer = new MutationObserver(() => {
    if (!container.querySelector(".intro")) dispose();
  });
  observer.observe(container, { childList: true });
  return dispose;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
