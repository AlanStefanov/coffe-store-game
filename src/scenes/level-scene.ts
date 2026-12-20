export interface LevelHudData {
  playerName: string;
  score: number;
  timeLeft: number;
  served: number;
  target: number;
}

export function renderHud(container: HTMLElement, data: LevelHudData): void {
  container.innerHTML = `
    <div class="hud" aria-label="Indicadores del turno">
      <div class="pill">Barista: ${escapeHtml(data.playerName)}</div>
      <div class="pill">Puntos: ${data.score}</div>
      <div class="pill">Pedidos: ${data.served}/${data.target}</div>
      <div class="pill">Tiempo: ${data.timeLeft}s</div>
    </div>
    <div class="panel scene scene--level" style="max-width:560px; text-align:center;">
      <p class="eyebrow">Turno en curso</p>
      <h2>Turno de prueba (Hito 1)</h2>
      <p>El café abre, la fila crece y alguien pidió un "flat white deconstruido" con espuma "conceptual".</p>
      <p class="muted">Simulación de partida en curso... (el gameplay real llega en el Hito 2, prometemos caos de verdad)</p>
      <p style="font-size:28px; margin: 8px 0;">☕ 🥑 💻 🎮</p>
      <p class="muted small">Respirá. Fingí que todo está bajo control. Así trabaja la industria.</p>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
