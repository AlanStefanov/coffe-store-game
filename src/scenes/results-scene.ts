import type { RunResult } from "../shared/types";

export interface ResultsSceneOptions {
  result: RunResult;
  submitStatus: string;
  onBack: () => void;
  onPlayAgain: () => void;
}

export function renderResults(
  container: HTMLElement,
  options: ResultsSceneOptions,
): void {
  const { result, submitStatus, onBack, onPlayAgain } = options;
  container.innerHTML = `
    <section class="panel scene scene--results">
      <p class="eyebrow">Cierre de caja emocional</p>
      <h2>Fin del turno</h2>
      <p><strong>${escapeHtml(result.displayName)}</strong>, sobreviviste al rush estético. El delantal pide aumento.</p>
      <div class="results-grid">
        <div class="result-stat"><span class="result-label">Puntaje</span><span class="result-value">${result.score}</span></div>
        <div class="result-stat"><span class="result-label">Café / Nivel</span><span class="result-value">C${result.cafeReached}-N${result.levelReached}</span></div>
        <div class="result-stat"><span class="result-label">Duración</span><span class="result-value">${(result.durationMs / 1000).toFixed(1)}s</span></div>
      </div>
      <p class="status-line">${escapeHtml(submitStatus)}</p>
      <div class="row scene-actions">
        <button id="btn-play-again" type="button">Jugar otro turno</button>
        <button id="btn-back-menu" type="button" class="secondary">Volver al menú</button>
      </div>
    </section>
  `;
  container.querySelector<HTMLButtonElement>("#btn-play-again")?.addEventListener("click", onPlayAgain, { once: true });
  container.querySelector<HTMLButtonElement>("#btn-back-menu")?.addEventListener("click", onBack, { once: true });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
