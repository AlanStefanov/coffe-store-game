import type { LeaderboardEntry } from "../services/ranking";
import type { PlayerProfile } from "../shared/types";

export function renderMenu(
  container: HTMLElement,
  profile: PlayerProfile,
  leaderboard: LeaderboardEntry[],
  status: string,
  onPlay: () => void,
): void {
  const rows = leaderboard.length
    ? leaderboard
        .map(
          (e, i) =>
            `<li>${i + 1}. <strong>${escapeHtml(e.displayName)}</strong> — ${e.score} pts <span class="muted">(C${e.cafeReached}-N${e.levelReached})</span></li>`,
        )
        .join("")
    : `<li class="muted">Todavía no hay puntajes. Rompé el hielo (y una taza).</li>`;

  container.innerHTML = `
    <section class="panel">
      <p class="muted">Barista: <strong>${escapeHtml(profile.displayName)}</strong></p>
      <h2>Menú del caos</h2>
      <p>${escapeHtml(status)}</p>
      <div class="row" style="margin-bottom:12px;">
        <button id="btn-play">Jugar turno de prueba</button>
      </div>
      <h3 style="margin:0 0 8px;">Top ranking</h3>
      <ol style="margin:0; padding-left: 20px;">${rows}</ol>
    </section>
  `;
  container.querySelector<HTMLButtonElement>("#btn-play")?.addEventListener("click", onPlay);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
