export interface LevelHudData {
  playerName: string;
  score: number;
  timeLeft: number;
  served: number;
  target: number;
}

export function renderHud(container: HTMLElement, data: LevelHudData): void {
  container.innerHTML = `
    <div class="hud">
      <div class="pill">Barista: ${escapeHtml(data.playerName)}</div>
      <div class="pill">Puntos: ${data.score}</div>
      <div class="pill">Pedidos: ${data.served}/${data.target}</div>
      <div class="pill">Tiempo: ${data.timeLeft}s</div>
    </div>
    <div class="panel" style="max-width:520px; text-align:center;">
      <h2>Turno de prueba (Hito 1)</h2>
      <p>El café abre, la fila crece y alguien pidió un "flat white deconstruido".</p>
      <p class="muted">Simulación de partida en curso... (el gameplay real llega en el Hito 2)</p>
      <p style="font-size:28px; margin: 8px 0;">☕ 🥑 💻 🎮</p>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
