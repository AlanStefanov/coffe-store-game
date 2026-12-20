import { validateDisplayName, sanitizeDisplayName } from "../services/ranking/ranking-model";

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
  container.innerHTML = `
    <section class="panel scene scene--name">
      <p class="muted">Ranking singleplayer (ego incluido)</p>
      <p class="eyebrow">Credencial de barista</p>
      <h2>¿Cómo te llamás, barista legendario?</h2>
      <p>Tu nombre aparece en el ranking. Elegí con sabiduría (o con ironía, que también vende).</p>
      <form id="name-form" class="stack" novalidate>
        <label class="field-label" for="player-name">Nombre artístico / laboral</label>
        <div class="row">
          <input id="player-name" name="player-name" type="text" maxlength="16" placeholder="Ej: LatteLarry" value="${escapeHtml(initialName)}" autocomplete="nickname" />
          <button id="btn-save-name" type="submit">Guardar nombre</button>
          ${canCancel ? '<button id="btn-cancel-name" type="button" class="secondary">Volver</button>' : ""}
        </div>
      </form>
      <p id="name-error" class="error" role="status" aria-live="polite"></p>
      <p class="muted">Sin nombre no hay gloria. Requisito mínimo: 3 caracteres y cero drama técnico.</p>
    </section>
  `;

  const form = container.querySelector<HTMLFormElement>("#name-form");
  const input = container.querySelector<HTMLInputElement>("#player-name");
  const btn = container.querySelector<HTMLButtonElement>("#btn-save-name");
  const cancelBtn = container.querySelector<HTMLButtonElement>("#btn-cancel-name");
  const err = container.querySelector<HTMLElement>("#name-error");

  cancelBtn?.addEventListener("click", () => onCancel?.(), { once: true });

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
    try {
      await onSubmit(name);
    } catch (e) {
      if (err) err.textContent = "No pude guardar el nombre. Probá de nuevo, con la misma fe de siempre.";
      console.error(e);
    } finally {
      if (btn) btn.disabled = false;
      if (cancelBtn) cancelBtn.disabled = false;
    }
  });

  input?.focus();
  input?.select();
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
