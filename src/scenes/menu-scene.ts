import type { LeaderboardEntry } from "../services/ranking";
import type { PlayerProfile } from "../shared/types";
import { mountIntroFrame } from "./intro-scene";

export interface MenuSceneOptions {
  profile: PlayerProfile;
  leaderboard: LeaderboardEntry[];
  status: string;
  onPlay: () => void;
  onChangeName: () => void;
  onBackToIntro: () => void;
}

export function renderMenu(
  container: HTMLElement,
  options: MenuSceneOptions,
): void {
  const { profile, leaderboard, status, onPlay, onChangeName, onBackToIntro } = options;
  const rows = leaderboard.length
    ? leaderboard
        .map(
          (e, i) =>
            `<li class="leaderboard-item"><span class="leaderboard-rank">${String(i + 1).padStart(2, "0")}</span><span class="leaderboard-name">${escapeHtml(e.displayName)}</span><span class="leaderboard-score">${e.score}<small> pts</small></span><span class="leaderboard-level">C${e.cafeReached} · N${e.levelReached}</span></li>`,
        )
        .join("")
    : `<li class="leaderboard-empty"><span class="leaderboard-empty__icon" aria-hidden="true">☕</span><strong>La primera taza del ranking</strong><span>Todavía no hay puntajes. Rompé el hielo (y una taza, pero con estilo).</span></li>`;

  mountIntroFrame(container, `
    <div class="intro__main lobby-main">
      <section class="lobby-card lobby-card--menu">
        <header class="lobby-card__header">
          <div>
            <p class="lobby-eyebrow"><span class="lobby-eyebrow__dot"></span>Menú principal</p>
            <h2 class="lobby-card__title">Menú del caos</h2>
            <p class="lobby-card__lead">La cafetera está caliente. El algoritmo, también.</p>
          </div>
          <div class="player-badge" title="Tu identidad barista">
            <span class="player-badge__icon" aria-hidden="true">✦</span>
            <span><small>Barista en turno</small><strong>${escapeHtml(profile.displayName)}</strong></span>
          </div>
        </header>
        <p class="lobby-status"><span class="lobby-status__dot"></span>${escapeHtml(status)}</p>
        <div class="lobby-actions">
          <button id="btn-play" type="button" class="intro__cta"><span aria-hidden="true">▶</span> Jugar Café 1 · Nivel 1</button>
          <button id="btn-change-name" type="button" class="lobby-secondary">Cambiar nombre</button>
          <button id="btn-back-intro" type="button" class="lobby-text-button">Ver intro</button>
        </div>
        <section class="leaderboard-block" aria-labelledby="leaderboard-title">
          <div class="leaderboard-title-row">
            <div><p class="lobby-eyebrow">El café de la fama</p><h3 id="leaderboard-title">Top ranking</h3></div>
            <span class="leaderboard-count">${leaderboard.length} ${leaderboard.length === 1 ? "barista" : "baristas"}</span>
          </div>
          <ol class="leaderboard-list">${rows}</ol>
        </section>
        <p class="lobby-card__footnote">Modo singleplayer <span>·</span> Drama también singleplayer, pero intenso.</p>
      </div>
    </div>
  `, { compact: true });
  container.querySelector<HTMLButtonElement>("#btn-play")?.addEventListener("click", onPlay, { once: true });
  container.querySelector<HTMLButtonElement>("#btn-change-name")?.addEventListener("click", onChangeName, { once: true });
  container.querySelector<HTMLButtonElement>("#btn-back-intro")?.addEventListener("click", onBackToIntro, { once: true });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
