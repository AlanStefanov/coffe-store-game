import { ORDER_RULES, MAX_ANGRY, MAX_KITCHEN_QUEUE, comboMultiplier } from "../gameplay/rules";
import type { ActionResult, LevelState } from "../gameplay/types";

export interface LevelHudData {
  playerName: string;
  levelTitle: string;
  state: LevelState;
  goalScore: number;
  message: ActionResult | null;
}

export function renderLevelHud(container: HTMLElement, data: LevelHudData): void {
  const { state } = data;
  const secondsLeft = Math.max(0, Math.ceil((state.timeLimitMs - state.elapsedMs) / 1000));
  const queued = state.customers.filter((c) => c.status === "queued").length;
  const pending = state.customers.filter((c) => c.status === "reading" || c.status === "readyToOrder").length;
  const cooking = state.kitchenQueue.length;
  const ready = state.customers.filter((c) => c.status === "ready").length;
  const multiplier = comboMultiplier(state.combo);
  const tone = data.message?.tone ?? "neutral";
  const scoreProgress = Math.min(100, Math.max(0, (state.score / Math.max(data.goalScore, 1)) * 100));
  const tutorial = getTutorialHint(state);
  const inventory = state.barista.inventory.map((item) => item?.kind === "coffee" ? `☕ Pedido mesa ${item.tableIndex + 1}` : item ? "♨ Tazas sucias" : "○ Mano libre");
  const queuedActions = state.barista.actionQueue.map((action, index) => `${index + 1}. ${actionLabel(action.type)}${action.tableIndex === undefined ? "" : ` · mesa ${action.tableIndex + 1}`}`).join(" → ");

  container.innerHTML = `
    <div class="hud" aria-label="Indicadores del turno">
      <div class="hud__group hud__identity">
        <div class="pill pill--identity"><span class="hud__label">Barista</span><strong>${escapeHtml(data.playerName)}</strong></div>
        <div class="pill pill--level"><span class="hud__label">En turno</span><strong>${escapeHtml(data.levelTitle)}</strong></div>
      </div>
      <div class="hud__group hud__stats">
        <div class="pill pill--score"><span class="hud__label">Caja · objetivo</span><strong>${state.cash}<small> / ${data.goalScore}</small></strong><span class="hud__meter"><span style="width:${scoreProgress}%"></span></span></div>
        <div class="pill ${state.combo > 1 ? "pill--hot" : ""}"><span class="hud__label">Combo</span><strong>×${multiplier.toFixed(1)}</strong></div>
        <div class="pill ${secondsLeft <= 10 ? "pill--danger" : ""}"><span class="hud__label">Tiempo</span><strong>${secondsLeft}<small> s</small></strong></div>
        <div class="pill ${state.angry > 0 ? "pill--danger" : ""}"><span class="hud__label">Enojados</span><strong>${state.angry}<small> / ${MAX_ANGRY}</small></strong></div>
      </div>
    </div>
    <div class="level-strip" aria-label="Estado del local">
      <span class="level-chip"><b>Fila</b>${queued}<small> · +${state.customers.filter((c) => c.status === "spawning").length} llegando</small></span>
      <span class="level-chip"><b>Menú / orden</b>${pending}</span>
      <span class="level-chip"><b>En barra</b>${cooking}/${MAX_KITCHEN_QUEUE}</span>
      <span class="level-chip"><b>Listos</b>${ready}</span>
      <span class="level-chip"><b>Mesas libres</b>${state.tables.filter((t) => t.status === "empty").length}/${state.tables.length}</span>
    </div>
    <div class="level-service-panel" aria-label="Tareas y manos del barista">
      <p class="level-service-panel__tutorial"><span>PRÓXIMO PASO</span>${escapeHtml(tutorial)}</p>
      <div class="level-service-panel__details"><span><b>Cola</b> ${queuedActions ? escapeHtml(queuedActions) : "Sin tareas"}</span><span><b>Manos</b> ${inventory.map(escapeHtml).join(" · ")}</span></div>
    </div>
    <div class="level-toast level-toast--${tone}" role="status" aria-live="polite">${escapeHtml(data.message?.message ?? "Tocá a un cliente para sentarlo, tomarle el pedido o servirlo.")}</div>
    <div class="level-hint">Fila: <b>grupo → mesa</b><span>·</span> Mesa: <b>orden · servir · cobrar · limpiar</b><span>·</span> Mostrador: <b>retirar</b><span>·</span> Fregadero: <b>vaciar manos</b><span class="level-hint__prep">Preparación: café ${state.brewTimeMs / 1000}s · toast ${state.brewTimeMs / 1000 + 3}s</span></div>
  `;
}

function getTutorialHint(state: LevelState): string {
  if (state.selectedCustomerId) {
    const selected = state.customers.find((customer) => customer.id === state.selectedCustomerId);
    return selected ? `Elegí una mesa vacía para ${selected.groupSize} persona${selected.groupSize === 1 ? "" : "s"}.` : "Elegí una mesa libre.";
  }
  if (state.customers.some((customer) => customer.status === "queued")) return "Hacé clic en un grupo de la fila y luego en una mesa libre.";
  if (state.customers.some((customer) => customer.status === "spawning")) return "Ya llega el primer grupo desde la puerta. Prepará una mesa libre.";
  if (state.customers.some((customer) => customer.status === "walkingToTable")) return "El grupo está llegando a la mesa; el menú se abrirá enseguida.";
  if (state.customers.some((customer) => customer.status === "readyToOrder")) return "Tocá la mesa con el ícono ¡ para que el barista tome el pedido.";
  if (state.customers.some((customer) => customer.status === "ready")) return "Retirá el café con el ícono de campana en el mostrador.";
  if (state.customers.some((customer) => customer.status === "pickedUp")) return "El barista lleva el café: al llegar, tocará servirlo. Tocá la mesa si hace falta.";
  if (state.customers.some((customer) => customer.status === "waitingForCheck")) return "Tocá una mesa con el ícono de cuenta para cobrar.";
  if (state.tables.some((table) => table.status === "dirty")) return "Tocá una mesa sucia para limpiarla y después vaciá las tazas en el fregadero.";
  if (state.customers.some((customer) => customer.status === "reading")) return "Los clientes están leyendo el menú. El primer pedido llega en un momento.";
  if (state.customers.some((customer) => customer.status === "drinking")) return "Dejalos disfrutar el café; enseguida van a pedir la cuenta.";
  return "El barista está en movimiento. Prepará la próxima acción.";
}

function actionLabel(type: LevelState["barista"]["actionQueue"][number]["type"]): string {
  return ({ takeOrder: "Tomar pedido", pickupCoffee: "Retirar", serveCoffee: "Servir", collectCheck: "Cobrar", cleanTable: "Limpiar", discardCups: "Vaciar" })[type];
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
