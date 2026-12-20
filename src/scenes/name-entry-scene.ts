import { validateDisplayName, sanitizeDisplayName } from "../services/ranking/ranking-model";
import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from "../shared/constants";

export function renderNameEntry(
  container: HTMLElement,
  initialName: string,
  onSubmit: (name: string) => Promise<void> | void,
): void {
  container.innerHTML = `
    <section class="panel">
      <p class="muted">Ranking singleplayer</p>
      <h2>¿Cómo te llamás, barista legendario?</h2>
      <p>Tu nombre aparece en el ranking. Elegí con sabiduría (o con ironía).</p>
      <label class="muted" for="player-name">Alias de barista (${DISPLAY_NAME_MIN}-${DISPLAY_NAME_MAX} caracteres)</label>
      <div class="row">
        <input id="player-name" name="player-name" type="text" maxlength="${DISPLAY_NAME_MAX}" placeholder="Ej: LatteLarry" autocomplete="nickname" aria-describedby="name-help name-error" />
        <button id="btn-save-name" type="button">Guardar nombre</button>
      </div>
      <p id="name-help" class="muted">Usá letras, números, espacios, punto, guion o guion bajo. Ej: "Latte Larry", "Moka-89".</p>
      <p id="name-error" class="error" role="status" aria-live="polite"></p>
      <p class="muted">Tip: si ya jugaste antes, lo recordamos en este navegador.</p>
    </section>
  `;

  const input = container.querySelector<HTMLInputElement>("#player-name");
  const btn = container.querySelector<HTMLButtonElement>("#btn-save-name");
  const err = container.querySelector<HTMLElement>("#name-error");

  if (input) {
    input.value = initialName;
    input.focus();
  }

  const submit = async () => {
    const name = sanitizeDisplayName(input?.value ?? "");
    const validation = validateDisplayName(name);
    if (validation) {
      if (err) err.textContent = validation;
      input?.focus();
      return;
    }
    if (err) err.textContent = "";
    if (btn) btn.disabled = true;
    if (input) input.disabled = true;
    try {
      await onSubmit(name);
    } catch (e) {
      if (err) err.textContent = "No pude guardar el nombre en este navegador. Probá de nuevo.";
      console.error(e);
    } finally {
      if (btn) btn.disabled = false;
      if (input) input.disabled = false;
    }
  };

  btn?.addEventListener("click", () => { void submit(); });
  input?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void submit();
    }
  });
  input?.addEventListener("input", () => {
    if (err?.textContent) err.textContent = "";
  });
}
