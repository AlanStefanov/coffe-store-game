import { validateDisplayName, sanitizeDisplayName } from "../services/ranking/ranking-model";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from "../shared/constants";
import { mountIntroFrame } from "./intro-scene";

export interface NameEntrySceneOptions {
  initialName: string;
  onSubmit: (name: string) => Promise<void> | void;
  onCancel?: () => void;
  canCancel?: boolean;
}

export function renderNameEntry(
  container: HTMLElement,
  options: NameEntrySceneOptions,
): void {
  const { initialName, onSubmit, onCancel, canCancel = false } = options;
  mountIntroFrame(container, `
    <div class="intro__main intro__main--name">
      <h2 class="intro__heading">¿Cómo te llamás, barista legendario?</h2>
      <p class="intro__copy">Tu alias aparecerá en el ranking. Elegilo con sabiduría (o con ironía, que también vende).</p>
      <form id="name-form" class="intro__form" novalidate>
        <label class="intro__label" for="player-name">Alias de barista (${DISPLAY_NAME_MIN}-${DISPLAY_NAME_MAX} caracteres)</label>
        <input id="player-name" name="player-name" type="text" maxlength="${DISPLAY_NAME_MAX}" placeholder="Ej: Latte Larry" value="${escapeHtml(initialName)}" autocomplete="nickname" aria-describedby="name-help name-error" />
        <p id="name-help" class="intro__hint">Letras, números, espacios, punto, guion o guion bajo.</p>
        <p id="name-error" class="intro__error" role="status" aria-live="polite"></p>
        <div class="intro__actions intro__actions--row">
          <button id="btn-save-name" type="submit" class="intro__cta">${canCancel ? "Guardar nombre" : "Guardar y jugar"}</button>
          ${canCancel ? '<button id="btn-cancel-name" type="button" class="intro__back">Volver al menú</button>' : ""}
        </div>
      </form>
    </div>
  `);

  const form = container.querySelector<HTMLFormElement>("#name-form");
  const input = container.querySelector<HTMLInputElement>("#player-name");
  const btn = container.querySelector<HTMLButtonElement>("#btn-save-name");
  const cancelBtn = container.querySelector<HTMLButtonElement>("#btn-cancel-name");
  const err = container.querySelector<HTMLElement>("#name-error");

  cancelBtn?.addEventListener("click", () => onCancel?.(), { once: true });

  input?.addEventListener("input", () => {
    if (err?.textContent) err.textContent = "";
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = sanitizeDisplayName(input?.value ?? "");
    const validation = validateDisplayName(name);
    if (validation) {
      if (err) err.textContent = validation;
      input?.focus();
      return;
    }
    if (err) err.textContent = "";
    if (btn) btn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;
    if (input) input.disabled = true;
    try {
      await onSubmit(name);
    } catch (e) {
      if (err) err.textContent = "No pude guardar el nombre en este navegador. Probá de nuevo.";
      console.error(e);
    } finally {
      if (btn) btn.disabled = false;
      if (cancelBtn) cancelBtn.disabled = false;
      if (input) input.disabled = false;
    }
  });

  input?.focus();
  input?.select();
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
