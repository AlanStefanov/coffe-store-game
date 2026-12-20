import type { LeaderboardEntry } from "../services/ranking";
import type { PlayerProfile } from "../shared/types";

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
            `<li class="leaderboard-item"><span class="leaderboard-rank">${i + 1}.</span> <span class="leaderboard-name">${escapeHtml(e.displayName)}</span> <span class="leaderboard-score">${e.score} pts</span> <span class="muted">(C${e.cafeReached}-N${e.levelReached})</span></li>`,
        )
        .join("")
    : `<li class="muted">Todavía no hay puntajes. Rompé el hielo (y una taza, pero con estilo).</li>`;

  container.innerHTML = `
    <section class="panel scene scene--menu">
      <div class="scene-header">
        <div>
          <p class="muted">Barista en turno</p>
          <p class="eyebrow">Menú principal</p>
          <h2>Menú del caos</h2>
        </div>
        <div class="badge-name" title="Tu identidad barista">${escapeHtml(profile.displayName)}</div>
      </div>
      <p>${escapeHtml(status)}</p>
      <div class="row scene-actions" style="margin-bottom:12px;">
        <button id="btn-play" type="button">Jugar turno de prueba</button>
        <button id="btn-change-name" type="button" class="secondary">Cambiar nombre</button>
        <button id="btn-back-intro" type="button" class="secondary">Ver intro</button>
      </div>
      <div class="leaderboard-block">
        <div class="leaderboard-title-row">
          <h3 style="margin:0;">Top ranking</h3>
          <span class="muted">Los más queridos por el algoritmo</span>
        </div>
        <ol class="leaderboard-list">${rows}</ol>
      </div>
      <p class="muted small">Modo: singleplayer. Drama: también singleplayer, pero intenso.</p>
    </section>
  `;
  container.querySelector<HTMLButtonElement>("#btn-play")?.addEventListener("click", onPlay, { once: true });
  container.querySelector<HTMLButtonElement>("#btn-change-name")?.addEventListener("click", onChangeName, { once: true });
  container.querySelector<HTMLButtonElement>("#btn-back-intro")?.addEventListener("click", onBackToIntro, { once: true });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
