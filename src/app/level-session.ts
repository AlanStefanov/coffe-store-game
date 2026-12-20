import { createCafeScene, type CafeScene } from "../render/cafe-scene";
import { cleanTable, collectCheck, createLevel, discardCups, pickupCoffee, seatCustomer, selectCustomer, serveCustomer, takeOrder, tick } from "../gameplay/rules";
import type { ActionResult, LevelState } from "../gameplay/types";
import type { LevelConfig } from "../campaign/types";
import { renderLevelHud } from "../scenes/level-scene";

export interface LevelOutcome {
  state: LevelState;
  durationMs: number;
}

interface LevelSessionOptions {
  config: LevelConfig;
  levelTitle: string;
  playerName: string;
  gameRoot: HTMLElement;
  uiRoot: HTMLElement;
}

const HUD_INTERVAL_MS = 200;

export async function runLevel(options: LevelSessionOptions): Promise<LevelOutcome> {
  const { config, levelTitle, playerName, gameRoot, uiRoot } = options;
  uiRoot.innerHTML = `<section class="lobby-card lobby-card--loading" role="status"><span class="loading-spinner" aria-hidden="true"></span><p class="lobby-eyebrow">Abriendo el local</p><p>Preparando espresso y tirando la foto del local aesthetic...</p></section>`;
  gameRoot.innerHTML = "";

  const scene: CafeScene = await createCafeScene(gameRoot, config.tables);

  let state = createLevel(config, config.tables);
  let message: ActionResult | null = { ok: true, message: "¡Bienvenida al turno! Elegí un grupo en la fila y después una mesa libre.", tone: "neutral" };
  const startedAt = performance.now();
  let last = startedAt;
  let hudAccumulator = HUD_INTERVAL_MS;

  const refresh = () => {
    scene.setState(state);
    renderLevelHud(uiRoot, { playerName, levelTitle, state, goalScore: config.goalScore, message });
  };

  return new Promise<LevelOutcome>((resolve) => {
    const apply = (action: (s: LevelState) => { state: LevelState; result: ActionResult }) => {
      if (state.status !== "playing") return;
      const r = action(state);
      state = r.state;
      message = r.result;
      refresh();
    };

    scene.onPick((pickId) => {
      if (state.status !== "playing") return;
      if (pickId.startsWith("pickup:")) {
        apply((s) => pickupCoffee(s, pickId.slice("pickup:".length)));
        return;
      }
      if (pickId === "sink") {
        apply(discardCups);
        return;
      }
      if (pickId.startsWith("table:")) {
        const tableIndex = Number(pickId.slice("table:".length));
        const selected = state.selectedCustomerId;
        if (selected) {
          apply((s) => seatCustomer(s, selected, tableIndex));
          return;
        }
        const customer = state.customers.find((entry) => entry.tableIndex === tableIndex);
        const table = state.tables[tableIndex];
        if (table?.status === "dirty") {
          apply((s) => cleanTable(s, tableIndex));
          return;
        }
        if (customer) {
          if (customer.status === "readyToOrder") apply((s) => takeOrder(s, customer.id));
          else if (customer.status === "pickedUp") apply((s) => serveCustomer(s, customer.id));
          else if (customer.status === "waitingForCheck") apply((s) => collectCheck(s, customer.id));
          else {
            message = { ok: true, message: tableHint(customer.status, customer.name), tone: "neutral" };
            refresh();
          }
          return;
        }
        message = { ok: true, message: "Mesa libre. Elegí un grupo de la fila para sentarlo aquí.", tone: "neutral" };
        refresh();
        return;
      }
      const customer = state.customers.find((entry) => entry.id === pickId);
      if (!customer) return;
      if (customer.status === "queued") {
        const selected = selectCustomer(state, customer.id);
        state = selected.state;
        message = selected.result;
      } else if (customer.status === "ready") {
        apply((s) => pickupCoffee(s, customer.id));
        return;
      } else {
        message = { ok: true, message: tableHint(customer.status, customer.name), tone: "neutral" };
      }
      refresh();
    });

    const loop = (now: number) => {
      if (state.status !== "playing") {
        finish(now);
        return;
      }
      const dt = Math.min(100, now - last);
      last = now;
      const next = tick(state, dt);
      state = next.state;
      const lastEvent = next.events.at(-1);
      if (lastEvent) {
        message = { ok: true, message: lastEvent, tone: "neutral" };
      }
      hudAccumulator += dt;
      if (hudAccumulator >= HUD_INTERVAL_MS || next.events.length > 0) {
        hudAccumulator = 0;
        refresh();
      }
      frame = requestAnimationFrame(loop);
    };

    let frame = requestAnimationFrame(loop);

    const finish = (now: number) => {
      cancelAnimationFrame(frame);
      scene.dispose();
      gameRoot.innerHTML = "";
      resolve({ state, durationMs: Math.round(now - startedAt) });
    };
    refresh();
  });
}

function tableHint(status: LevelState["customers"][number]["status"], name: string): string {
  switch (status) {
    case "spawning": return `${name} está entrando al local. Enseguida llega a la fila.`;
    case "reading": return `${name} está leyendo el menú. Un instante…`;
    case "walkingToTable": return `${name} camina hacia su mesa.`;
    case "readyToOrder": return `${name} está listo para ordenar. El barista va hacia la mesa.`;
    case "cooking": return `${name}: pedido en preparación. El aroma ya está trabajando horas extra.`;
    case "ready": return `${name}: café listo en el mostrador. Retiralo antes de que se enfríe.`;
    case "pickedUp": return `${name}: llevás su pedido. Tocá su mesa para servir.`;
    case "drinking": return `${name} está disfrutando el café. La cuenta llega después.`;
    case "waitingForCheck": return `${name} pidió la cuenta. Tocá la mesa para cobrar.`;
    case "exiting": return `${name} se retira. La mesa necesita limpieza.`;
    case "queued": return `${name} espera una mesa. Seleccionalo y asignale una.`;
  }
}
