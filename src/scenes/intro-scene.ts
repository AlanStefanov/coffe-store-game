import { GAME_TITLE, TAGLINE } from "../shared/constants";

export function renderIntro(container: HTMLElement, onContinue: () => void): void {
  container.innerHTML = `
    <section class="panel">
      <p class="muted">Simulador de estrés artesanal</p>
      <h1>${GAME_TITLE}</h1>
      <p>${TAGLINE}</p>
      <p>Serví cafés imposibles, avocado toasts deconstruidos y clientes que piden "vibras"...
      antes de que su paciencia se evapore como leche de avena orgánica.</p>
      <div class="row">
        <button id="btn-start">Empezar turno</button>
      </div>
      <p class="muted">Tip: sonreí. El cliente "está en un proceso".</p>
    </section>
  `;
  container.querySelector<HTMLButtonElement>("#btn-start")?.addEventListener("click", onContinue);
}
