import { validateDisplayName, sanitizeDisplayName } from "../services/ranking/ranking-model";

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
      <div class="row">
        <input id="player-name" type="text" maxlength="16" placeholder="Ej: LatteLarry" value="${initialName}" />
        <button id="btn-save-name">Guardar nombre</button>
      </div>
      <p id="name-error" class="error"></p>
      <p class="muted">Luego conectamos login con Google (v2) para sincronizar tu progreso.</p>
    </section>
  `;

  const input = container.querySelector<HTMLInputElement>("#player-name");
  const btn = container.querySelector<HTMLButtonElement>("#btn-save-name");
  const err = container.querySelector<HTMLElement>("#name-error");

  btn?.addEventListener("click", async () => {
    const name = sanitizeDisplayName(input?.value ?? "");
    const validation = validateDisplayName(name);
    if (validation) {
      if (err) err.textContent = validation;
      return;
    }
    if (err) err.textContent = "";
    if (btn) btn.disabled = true;
    try {
      await onSubmit(name);
    } catch (e) {
      if (err) err.textContent = "No pude guardar el nombre. Probá de nuevo.";
      console.error(e);
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}
