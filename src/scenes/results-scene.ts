import type { RunResult } from "../shared/types";
import { escapeHtml } from "../shared/utils";
import { mountIntroFrame } from "./intro-scene";

export type SubmitStatus = "sending" | "saved" | "error";

export interface ResultsSceneOptions {
  result: RunResult;
  outcome: "ganado" | "perdido";
  submitStatus: SubmitStatus;
  onBack: () => void;
  onPlayAgain: () => void;
}

export function renderResults(
  container: HTMLElement,
  options: ResultsSceneOptions,
): void {
  const { result, outcome, submitStatus, onBack, onPlayAgain } = options;
  const headline = outcome === "ganado" ? "¡Llegaste al objetivo!" : "Se terminó el turno";
  const summary = outcome === "ganado"
    ? "El rush estético no pudo con vos. La caja cerró con dignidad."
    : "El rush estético apretó, pero el delantal ya conoce el camino.";
  const submit = submitUi(submitStatus);

  mountIntroFrame(container, `
    <div class="intro__main lobby-main lobby-main--results">
      <section class="lobby-card lobby-card--results ${outcome === "ganado" ? "lobby-card--won" : "lobby-card--lost"}">
        <p class="lobby-eyebrow"><span class="lobby-eyebrow__dot"></span>Resumen del turno</p>
        <h2 class="lobby-card__title">${headline}</h2>
        <p class="lobby-card__lead"><strong>${escapeHtml(result.displayName)}</strong>, ${summary}</p>
        <div class="results-grid" aria-label="Resumen de la partida">
          <div class="result-stat result-stat--score"><span class="result-label">Puntaje final</span><span class="result-value">${formatPoints(result.score)}<small> pts</small></span></div>
          <div class="result-stat"><span class="result-label">Café / nivel alcanzado</span><span class="result-value">Café ${result.cafeReached} <small>·</small> Nivel ${result.levelReached}</span></div>
          <div class="result-stat"><span class="result-label">Duración del turno</span><span class="result-value">${formatDuration(result.durationMs)}<small></small></span></div>
        </div>
        <p class="lobby-status lobby-status--result lobby-status--${submit.tone}" role="status" aria-live="polite">
          <span class="lobby-status__dot" aria-hidden="true"></span>
          <span><span class="lobby-status__label">Ranking:</span> ${escapeHtml(submit.text)}</span>
        </p>
        <div class="lobby-actions lobby-actions--results">
          <button id="btn-play-again" type="button" class="intro__cta">Jugar otro turno</button>
          <button id="btn-back-menu" type="button" class="lobby-secondary">Volver al menú</button>
        </div>
      </section>
    </div>
  `, { compact: true });
  container.querySelector<HTMLButtonElement>("#btn-play-again")?.addEventListener("click", onPlayAgain, { once: true });
  container.querySelector<HTMLButtonElement>("#btn-back-menu")?.addEventListener("click", onBack, { once: true });
}

function submitUi(status: SubmitStatus): { text: string; tone: "sending" | "saved" | "error" } {
  switch (status) {
    case "sending":
      return { text: "Enviando tu puntaje al ranking...", tone: "sending" };
    case "saved":
      return { text: "Puntaje guardado en el ranking. La falsa modestia también suma.", tone: "saved" };
    case "error":
      return { text: "No se pudo enviar el puntaje al ranking. Tu resultado quedó visible en esta pantalla.", tone: "error" };
  }
}

function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} s`;
  return `${minutes} min ${String(seconds).padStart(2, "0")} s`;
}

function formatPoints(score: number): string {
  return new Intl.NumberFormat("es-AR").format(score);
}
