import { MAX_ANGRY, MAX_KITCHEN_QUEUE, comboMultiplier } from "../gameplay/rules";
import type { ActionResult, LevelState } from "../gameplay/types";

export interface LevelHudData {
  playerName: string;
  levelTitle: string;
  state: LevelState;
  goalScore: number;
  message: ActionResult | null;
}

interface HudRefs {
  root: HTMLDivElement;
  playerName: HTMLElement;
  levelTitle: HTMLElement;
  score: HTMLElement;
  scoreGoal: HTMLElement;
  scoreMeter: HTMLElement;
  comboPill: HTMLElement;
  combo: HTMLElement;
  timePill: HTMLElement;
  time: HTMLElement;
  angryPill: HTMLElement;
  angry: HTMLElement;
  queue: HTMLElement;
  spawning: HTMLElement;
  pending: HTMLElement;
  bar: HTMLElement;
  ready: HTMLElement;
  freeTables: HTMLElement;
  served: HTMLElement;
  tutorial: HTMLElement;
  queueActions: HTMLElement;
  hands: HTMLElement;
  toast: HTMLElement;
}

const HUD_REFS_KEY = "__latteHudRefs";

export function renderLevelHud(container: HTMLElement, data: LevelHudData): void {
  const refs = ensureHud(container, data);
  const { state } = data;
  const secondsLeft = Math.max(0, Math.ceil((state.timeLimitMs - state.elapsedMs) / 1000));
  const queued = state.customers.filter((c) => c.status === "queued").length;
  const spawning = state.customers.filter((c) => c.status === "spawning").length;
  const pending = state.customers.filter((c) => c.status === "reading" || c.status === "readyToOrder").length;
  const cooking = state.kitchenQueue.length;
  const ready = state.customers.filter((c) => c.status === "ready").length;
  const multiplier = comboMultiplier(state.combo);
  const tone = data.message?.tone ?? "neutral";
  const scoreProgress = Math.min(100, Math.max(0, (state.score / Math.max(data.goalScore, 1)) * 100));
  const tutorial = getTutorialHint(state);
  const inventory = state.barista.inventory
    .map((item) => (item?.kind === "coffee" ? `☕ Pedido mesa ${item.tableIndex + 1}` : item ? "♨ Tazas sucias" : "○ Mano libre"))
    .join(" · ");
  const queuedActions = state.barista.actionQueue.length === 0
    ? "Sin tareas en cola"
    : state.barista.actionQueue
        .map((action, index) => `${index + 1}. ${actionLabel(action.type)}${action.tableIndex === undefined ? "" : ` · mesa ${action.tableIndex + 1}`}`)
        .join(" → ");
  const toastText = data.message?.message ?? "Tocá un grupo en la fila para sentarlo, y después seguí los íconos de la mesa.";

  setText(refs.playerName, data.playerName);
  setText(refs.levelTitle, data.levelTitle);
  setText(refs.score, String(state.score));
  setText(refs.scoreGoal, ` / ${data.goalScore}`);
  refs.scoreMeter.style.width = `${scoreProgress}%`;
  setText(refs.combo, `×${multiplier.toFixed(1)}`);
  refs.comboPill.classList.toggle("pill--hot", state.combo > 1);
  setText(refs.time, String(secondsLeft));
  refs.timePill.classList.toggle("pill--danger", secondsLeft <= 10);
  setText(refs.angry, String(state.angry));
  refs.angryPill.classList.toggle("pill--danger", state.angry > 0);
  setText(refs.queue, String(queued));
  setText(refs.spawning, spawning > 0 ? ` · +${spawning} llegando` : "");
  setText(refs.pending, String(pending));
  setText(refs.bar, `${cooking}/${MAX_KITCHEN_QUEUE}`);
  setText(refs.ready, String(ready));
  setText(refs.freeTables, `${state.tables.filter((t) => t.status === "empty").length}/${state.tables.length}`);
  setText(refs.served, `${state.served}`);
  setText(refs.tutorial, tutorial);
  setText(refs.queueActions, queuedActions);
  setText(refs.hands, inventory);
  setText(refs.toast, toastText);
  refs.toast.className = `level-toast level-toast--${tone}`;
}

function ensureHud(container: HTMLElement, data: LevelHudData): HudRefs {
  const existing = (container as HTMLElement & { [HUD_REFS_KEY]?: HudRefs })[HUD_REFS_KEY];
  if (existing && container.contains(existing.root)) return existing;

  container.innerHTML = `
    <div class="hud-root">
      <div class="hud" aria-label="Indicadores del turno">
        <div class="hud__group hud__identity">
          <div class="pill pill--identity"><span class="hud__label">Barista</span><strong data-hud="playerName"></strong></div>
          <div class="pill pill--level"><span class="hud__label">En turno</span><strong data-hud="levelTitle"></strong></div>
        </div>
        <div class="hud__group hud__stats">
          <div class="pill pill--score"><span class="hud__label">Puntaje / objetivo</span><strong><span data-hud="score"></span><small data-hud="scoreGoal"></small></strong><span class="hud__meter" aria-hidden="true"><span data-hud="scoreMeter"></span></span></div>
          <div class="pill" data-hud="comboPill"><span class="hud__label">Combo</span><strong data-hud="combo"></strong></div>
          <div class="pill" data-hud="timePill"><span class="hud__label">Tiempo restante</span><strong><span data-hud="time"></span><small> s</small></strong></div>
          <div class="pill" data-hud="angryPill"><span class="hud__label">Clientes enojados</span><strong><span data-hud="angry"></span><small> / ${MAX_ANGRY}</small></strong></div>
        </div>
      </div>
      <div class="level-strip" aria-label="Estado del local">
        <span class="level-chip"><b>Fila</b><span data-hud="queue"></span><small data-hud="spawning"></small></span>
        <span class="level-chip"><b>Menú / orden</b><span data-hud="pending"></span></span>
        <span class="level-chip"><b>En barra</b><span data-hud="bar"></span></span>
        <span class="level-chip"><b>Listos para servir</b><span data-hud="ready"></span></span>
        <span class="level-chip"><b>Mesas libres</b><span data-hud="freeTables"></span></span>
        <span class="level-chip"><b>Pedidos servidos</b><span data-hud="served"></span></span>
      </div>
      <div class="level-service-panel" aria-label="Tareas y manos del barista">
        <p class="level-service-panel__tutorial"><span>PRÓXIMO PASO</span><span data-hud="tutorial"></span></p>
        <div class="level-service-panel__details"><span><b>Cola</b> <span data-hud="queueActions"></span></span><span><b>Manos</b> <span data-hud="hands"></span></span></div>
      </div>
      <div class="level-toast level-toast--neutral" data-hud="toast" role="status" aria-live="polite" aria-atomic="true"></div>
      <div class="level-hint">Fila: <b>grupo → mesa</b><span>·</span> Mesa: <b>orden · servir · cobrar · limpiar</b><span>·</span> Mostrador: <b>retirar</b><span>·</span> Fregadero: <b>vaciar manos</b><span class="level-hint__prep">Preparación: café ${data.state.brewTimeMs / 1000}s · toast ${data.state.brewTimeMs / 1000 + 3}s</span></div>
    </div>
  `;

  const q = <T extends HTMLElement>(name: string): T => {
    const el = container.querySelector<T>(`[data-hud="${name}"]`);
    if (!el) throw new Error(`No se encontró el nodo del HUD: ${name}`);
    return el;
  };

  const refs: HudRefs = {
    root: container.querySelector<HTMLDivElement>(".hud-root") as HTMLDivElement,
    playerName: q("playerName"),
    levelTitle: q("levelTitle"),
    score: q("score"),
    scoreGoal: q("scoreGoal"),
    scoreMeter: q("scoreMeter"),
    comboPill: q("comboPill"),
    combo: q("combo"),
    timePill: q("timePill"),
    time: q("time"),
    angryPill: q("angryPill"),
    angry: q("angry"),
    queue: q("queue"),
    spawning: q("spawning"),
    pending: q("pending"),
    bar: q("bar"),
    ready: q("ready"),
    freeTables: q("freeTables"),
    served: q("served"),
    tutorial: q("tutorial"),
    queueActions: q("queueActions"),
    hands: q("hands"),
    toast: q("toast"),
  };
  (container as HTMLElement & { [HUD_REFS_KEY]?: HudRefs })[HUD_REFS_KEY] = refs;
  return refs;
}

function setText(el: HTMLElement, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}

function getTutorialHint(state: LevelState): string {
  if (state.selectedCustomerId) {
    const selected = state.customers.find((customer) => customer.id === state.selectedCustomerId);
    return selected ? `Elegí una mesa libre para ${selected.groupSize} persona${selected.groupSize === 1 ? "" : "s"}.` : "Elegí una mesa libre para el grupo seleccionado.";
  }
  if (state.customers.some((customer) => customer.status === "queued")) return "Tocá un grupo de la fila y después una mesa libre.";
  if (state.customers.some((customer) => customer.status === "spawning")) return "Ya llega un grupo desde la puerta. Prepará una mesa libre.";
  if (state.customers.some((customer) => customer.status === "walkingToTable")) return "El grupo está llegando a la mesa; el menú se abre enseguida.";
  if (state.customers.some((customer) => customer.status === "readyToOrder")) return "Tocá la mesa con ¡ para tomar el pedido.";
  if (state.customers.some((customer) => customer.status === "ready")) return "Retirá el café listo en el mostrador (campana).";
  if (state.customers.some((customer) => customer.status === "pickedUp")) return "Llevás un café en mano: tocá la mesa para servirlo.";
  if (state.customers.some((customer) => customer.status === "waitingForCheck")) return "Tocá la mesa con la cuenta para cobrar.";
  if (state.tables.some((table) => table.status === "dirty")) return "Limpiá una mesa sucia y después vaciá las tazas en el fregadero.";
  if (state.customers.some((customer) => customer.status === "reading")) return "Los clientes leen el menú; en un momento piden.";
  if (state.customers.some((customer) => customer.status === "drinking")) return "Están tomando el café. Enseguida piden la cuenta.";
  return "Turno bajo control. Prepará la próxima acción.";
}

function actionLabel(type: LevelState["barista"]["actionQueue"][number]["type"]): string {
  return ({ takeOrder: "Tomar pedido", pickupCoffee: "Retirar café", serveCoffee: "Servir", collectCheck: "Cobrar", cleanTable: "Limpiar mesa", discardCups: "Vaciar tazas" })[type];
}
