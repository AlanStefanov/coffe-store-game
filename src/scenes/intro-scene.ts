import { GAME_TITLE, TAGLINE } from "../shared/constants";

export interface IntroSceneOptions {
  onContinue: () => void;
  ctaLabel?: string;
  note?: string;
}

export function renderIntro(container: HTMLElement, options: IntroSceneOptions): void {
  const ctaLabel = options.ctaLabel ?? "Empezar turno";
  const note = options.note ?? "Tip: sonreí. El cliente \"está en un proceso\".";

  container.innerHTML = `
    <section class="panel scene scene--intro">
      <p class="muted">Simulador de estrés artesanal</p>
      <p class="eyebrow">Turno nuevo, ansiedad recién molida</p>
      <h1>${GAME_TITLE}</h1>
      <p class="lead">${TAGLINE}</p>
      <p>Serví cafés imposibles, avocado toasts deconstruidos y clientes que piden "vibras"...
      antes de que su paciencia se evapore como leche de avena orgánica.</p>
      <div class="row scene-actions">
        <button id="btn-start" type="button">${escapeHtml(ctaLabel)}</button>
      </div>
      <p class="muted">${escapeHtml(note)}</p>
    </section>
  `;
  container.querySelector<HTMLButtonElement>("#btn-start")?.addEventListener("click", options.onContinue, { once: true });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
