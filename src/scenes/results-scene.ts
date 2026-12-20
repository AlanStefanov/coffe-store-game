import type { RunResult } from "../shared/types";
import { mountIntroFrame } from "./intro-scene";

export interface ResultsSceneOptions {
  result: RunResult;
  outcome: "ganado" | "perdido";
  submitStatus: string;
  onBack: () => void;
  onPlayAgain: () => void;
}

export function renderResults(
  container: HTMLElement,
  options: ResultsSceneOptions,
): void {
  const { result, outcome, submitStatus, onBack, onPlayAgain } = options;
  const headline = outcome === "ganado" ? "¡Llegaste al objetivo!" : "Se acabó el turno";
  mountIntroFrame(container, `
    <div class="intro__main lobby-main lobby-main--results">
      <section class="lobby-card lobby-card--results ${outcome === "ganado" ? "lobby-card--won" : "lobby-card--lost"}">
        <p class="lobby-eyebrow"><span class="lobby-eyebrow__dot"></span>Cierre de caja emocional</p>
        <h2 class="lobby-card__title">${headline}</h2>
        <p class="lobby-card__lead"><strong>${escapeHtml(result.displayName)}</strong>, sobreviviste al rush estético. El delantal pide aumento.</p>
        <div class="results-grid">
          <div class="result-stat result-stat--score"><span class="result-label">Puntaje final</span><span class="result-value">${result.score}<small> pts</small></span></div>
          <div class="result-stat"><span class="result-label">Café · Nivel</span><span class="result-value">C${result.cafeReached} <small>·</small> N${result.levelReached}</span></div>
          <div class="result-stat"><span class="result-label">Tiempo en turno</span><span class="result-value">${(result.durationMs / 1000).toFixed(1)}<small> s</small></span></div>
        </div>
        <p class="lobby-status lobby-status--result">${escapeHtml(submitStatus)}</p>
        <div class="lobby-actions lobby-actions--results">
          <button id="btn-play-again" type="button" class="intro__cta">Jugar otro turno</button>
          <button id="btn-back-menu" type="button" class="lobby-secondary">Volver al menú</button>
        </div>
      </div>
    </div>
  `, { compact: true });
  container.querySelector<HTMLButtonElement>("#btn-play-again")?.addEventListener("click", onPlayAgain, { once: true });
  container.querySelector<HTMLButtonElement>("#btn-back-menu")?.addEventListener("click", onBack, { once: true });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
