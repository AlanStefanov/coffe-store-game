import type { RunResult } from "../shared/types";

export function renderResults(
  container: HTMLElement,
  result: RunResult,
  submitStatus: string,
  onBack: () => void,
): void {
  container.innerHTML = `
    <section class="panel">
      <h2>Fin del turno</h2>
      <p><strong>${escapeHtml(result.displayName)}</strong>, sobreviviste al rush estético.</p>
      <p>Puntaje: <strong>${result.score}</strong></p>
      <p class="muted">Café ${result.cafeReached} · Nivel ${result.levelReached} · Duración ${(result.durationMs / 1000).toFixed(1)}s</p>
      <p>${escapeHtml(submitStatus)}</p>
      <div class="row">
        <button id="btn-back-menu">Volver al menú</button>
      </div>
    </section>
  `;
  container.querySelector<HTMLButtonElement>("#btn-back-menu")?.addEventListener("click", onBack);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
