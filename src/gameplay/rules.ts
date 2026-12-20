import type { LevelConfig } from "../campaign/types";
import { findWalkPath, HOME_NODE, PICKUP_COUNTER_NODE, TABLE_APPROACH_POSITIONS, TRASH_SINK_NODE } from "./navigation";
import type { ActionResult, BaristaAction, BaristaActionType, Customer, InventoryItem, LevelState, OrderKind, Point2D, SpawnEntry, Table } from "./types";

export const ORDER_RULES: Record<OrderKind, { label: string; prepMs: number; points: number }> = {
  cafe: { label: "Flat white de avena (nombre impronunciable)", prepMs: 5000, points: 100 },
  toast: { label: "Avocado toast deconstruido", prepMs: 8000, points: 150 },
};

export const CUSTOMER_PATIENCE_MS = 60_000;
export const QUEUE_PATIENCE_MS = 60_000;
export const MAX_ANGRY = 3;
export const COMBO_WINDOW_MS = 8_000;
export const MAX_COMBO_MULTIPLIER = 3;
export const MAX_KITCHEN_QUEUE = 5;
export const MAX_ACTION_QUEUE = 8;
export const INTERACTION_TIME_MS = 300;

const NAMES = ["Sofi (remoto)", "Tomi del yoga", "Lucía con laptop", "Bruno sin cafeína", "Mía (vibras)", "Facu el influencer", "Abril del cold brew", "Nico sin leche"];
const ORDER_CYCLE: OrderKind[] = ["cafe", "cafe", "toast", "cafe", "cafe", "toast"];

export function buildSpawnQueue(
  customers: number,
  timeLimitMs: number,
  initialDelayMs = 2000,
  intervalMs = 12_000,
  groupSizes: number[] = [],
): SpawnEntry[] {
  return Array.from({ length: customers }, (_, i) => ({
    atMs: initialDelayMs + i * intervalMs,
    name: NAMES[i % NAMES.length],
    order: ORDER_CYCLE[i % ORDER_CYCLE.length],
    groupSize: Math.max(1, groupSizes[i % groupSizes.length] ?? 1),
  })).filter((entry) => entry.atMs < timeLimitMs);
}

export function createLevel(config: LevelConfig, tableCount = config.tables): LevelState {
  const timeLimitMs = config.timeLimitSec * 1000;
  const tables: Table[] = Array.from({ length: tableCount }, (_, index) => ({
    index,
    customerId: null,
    capacity: config.tableCapacities?.[index] ?? 2,
    status: "empty",
    dirtyCups: 0,
  }));
  return {
    goalScore: config.goalScore,
    timeLimitMs,
    elapsedMs: 0,
    score: 0,
    cash: 0,
    served: 0,
    angry: 0,
    combo: 0,
    comboTimerMs: 0,
    status: "playing",
    tables,
    customers: [],
    selectedCustomerId: null,
    barista: {
      position: { ...HOME_NODE },
      path: [],
      actionQueue: [],
      interactionMs: 0,
      speed: 3.8,
      inventory: [null, null],
      nextActionId: 1,
    },
    spawnQueue: buildSpawnQueue(
      config.customers,
      timeLimitMs,
      (config.initialSpawnDelaySec ?? 2) * 1000,
      (config.spawnIntervalSec ?? 12) * 1000,
      config.groupSizes ?? [],
    ),
    kitchenQueue: [],
    cookingProgressMs: 0,
    lastComboAction: null,
    menuReadMs: (config.menuReadSec ?? 3) * 1000,
    brewTimeMs: (config.brewTimeSec ?? 5) * 1000,
    consumeTimeMs: (config.consumeTimeSec ?? 6) * 1000,
    basePrice: config.basePrice ?? 100,
    nextId: 1,
  };
}

export function comboMultiplier(combo: number): number {
  if (combo <= 1) return 1;
  if (combo === 2) return 1.2;
  if (combo === 3) return 1.5;
  return Math.min(MAX_COMBO_MULTIPLIER, 2 + (combo - 4) * 0.5);
}

export function patienceRatio(customer: Customer): number {
  return Math.max(0, customer.patienceMs / customer.maxPatienceMs);
}

export function selectCustomer(state: LevelState, customerId: string): { state: LevelState; result: ActionResult } {
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer || customer.status !== "queued") return fail(state, "Ese grupo ya no está en la fila.");
  return {
    state: { ...state, selectedCustomerId: customerId },
    result: { ok: true, message: `${customer.name}: elegí una mesa libre para ${customer.groupSize}.`, tone: "neutral" },
  };
}

export function seatCustomer(state: LevelState, customerId: string, tableIndex?: number): { state: LevelState; result: ActionResult } {
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer || customer.status !== "queued") return fail(state, "Ese grupo ya no está esperando mesa.");
  const table = tableIndex === undefined
    ? state.tables.find((candidate) => candidate.status === "empty" && candidate.capacity >= customer.groupSize)
    : state.tables.find((candidate) => candidate.index === tableIndex);
  if (!table || table.status !== "empty") return fail(state, "Esa mesa está ocupada o todavía hay que limpiarla.");
  if (table.capacity < customer.groupSize) return fail(state, `Ese grupo necesita mesa para ${customer.groupSize}.`);

  const next = clone(state);
  const seated = next.customers.find((entry) => entry.id === customerId)!;
  seated.status = "walkingToTable";
  seated.tableIndex = table.index;
  seated.patienceMs = seated.maxPatienceMs;
  seated.phaseTimerMs = 650;
  next.tables[table.index].customerId = seated.id;
  next.tables[table.index].status = "occupied";
  next.selectedCustomerId = null;
  return { state: next, result: { ok: true, message: `${seated.name} camina hacia la mesa ${table.index + 1}. Después tendrá ${next.menuReadMs / 1000}s para leer el menú.`, tone: "good" } };
}

export function enqueueAction(
  state: LevelState,
  type: BaristaActionType,
  customerId?: string,
  tableIndex?: number,
): { state: LevelState; result: ActionResult } {
  if (state.barista.actionQueue.length >= MAX_ACTION_QUEUE) return fail(state, "La cola del barista está llena. Terminá alguna tarea antes de sumar otra.");
  const customer = customerId ? state.customers.find((entry) => entry.id === customerId) : undefined;
  const table = tableIndex === undefined ? undefined : state.tables[tableIndex];
  if (customerId && !customer) return fail(state, "Ese cliente ya no está en el local.");
  if (tableIndex !== undefined && !table) return fail(state, "No encontré esa mesa.");
  const resolvedTableIndex = tableIndex ?? customer?.tableIndex ?? undefined;
  if (state.barista.actionQueue.some((action) => action.type === type && action.customerId === customerId && action.tableIndex === resolvedTableIndex)) {
    return fail(state, "Esa tarea ya está en la cola del barista.");
  }

  switch (type) {
    case "takeOrder":
      if (!customer || customer.status !== "readyToOrder") return fail(state, "Ese grupo todavía está leyendo el menú.");
      if (state.kitchenQueue.length >= MAX_KITCHEN_QUEUE) return fail(state, "La barra está saturada. Ni el espresso da abasto.");
      break;
    case "pickupCoffee":
      if (!customer || customer.status !== "ready") return fail(state, "Ese café todavía no está listo para retirar.");
      if (!state.barista.inventory.some((slot) => slot === null)) return fail(state, "Manos llenas. Serví o descartá algo antes de retirar otro pedido.");
      break;
    case "serveCoffee":
      if (!customer || customer.status !== "pickedUp") return fail(state, "Primero retirà el café correcto del mostrador.");
      if (!state.barista.inventory.some((slot) => slot?.kind === "coffee" && slot.customerId === customer.id)) return fail(state, "No llevás el café de esa mesa.");
      break;
    case "collectCheck":
      if (!customer || customer.status !== "waitingForCheck") return fail(state, "Todavía no pidieron la cuenta.");
      break;
    case "cleanTable":
      if (!table || table.status !== "dirty") return fail(state, "Esa mesa todavía no necesita limpieza.");
      if (!state.barista.inventory.some((slot) => slot === null)) return fail(state, "Manos llenas. Vaciá las tazas en el fregadero primero.");
      break;
    case "discardCups":
      if (!state.barista.inventory.some((slot) => slot?.kind === "dirtyCups")) return fail(state, "No llevás tazas sucias para descartar.");
      break;
  }

  const target = actionTarget(type, resolvedTableIndex);
  if (!target) return fail(state, "No hay un destino válido para esa tarea.");
  const next = clone(state);
  const action: BaristaAction = {
    id: `a${next.barista.nextActionId++}`,
    type,
    ...(customerId ? { customerId } : {}),
    ...(resolvedTableIndex !== undefined ? { tableIndex: resolvedTableIndex } : {}),
    target,
  };
  const wasIdle = next.barista.actionQueue.length === 0 && next.barista.interactionMs === 0;
  next.barista.actionQueue.push(action);
  if (wasIdle) next.barista.path = findWalkPath(next.barista.position, target, next.tables.length);
  return { state: next, result: { ok: true, message: `${actionLabel(type)} añadida a la cola${next.barista.actionQueue.length > 1 ? ` · posición ${next.barista.actionQueue.length}` : ""}.`, tone: "good" } };
}

export function takeOrder(state: LevelState, customerId: string): { state: LevelState; result: ActionResult } {
  return enqueueAction(state, "takeOrder", customerId);
}

export function pickupCoffee(state: LevelState, customerId: string): { state: LevelState; result: ActionResult } {
  return enqueueAction(state, "pickupCoffee", customerId);
}

export function serveCustomer(state: LevelState, customerId: string): { state: LevelState; result: ActionResult } {
  return enqueueAction(state, "serveCoffee", customerId);
}

export function collectCheck(state: LevelState, customerId: string): { state: LevelState; result: ActionResult } {
  return enqueueAction(state, "collectCheck", customerId);
}

export function cleanTable(state: LevelState, tableIndex: number): { state: LevelState; result: ActionResult } {
  return enqueueAction(state, "cleanTable", undefined, tableIndex);
}

export function discardCups(state: LevelState): { state: LevelState; result: ActionResult } {
  return enqueueAction(state, "discardCups");
}

export function tick(state: LevelState, dtMs: number): { state: LevelState; events: string[] } {
  if (state.status !== "playing") return { state, events: [] };
  const next = clone(state);
  const events: string[] = [];
  const dt = Math.max(0, dtMs);
  next.elapsedMs += dt;

  const due = next.spawnQueue.filter((entry) => entry.atMs <= next.elapsedMs);
  next.spawnQueue = next.spawnQueue.filter((entry) => entry.atMs > next.elapsedMs);
  for (const entry of due) {
    const customer = spawn(next, entry);
    events.push(`${customer.name} (${customer.groupSize}) llega a la fila.`);
  }

  advanceCustomers(next, dt, events);
  advanceKitchen(next, dt, events);
  if (next.comboTimerMs > 0) {
    next.comboTimerMs = Math.max(0, next.comboTimerMs - dt);
    if (next.comboTimerMs === 0) {
      next.combo = 0;
      next.lastComboAction = null;
    }
  }
  advanceBarista(next, dt, events);

  const fullyServed = next.spawnQueue.length === 0
    && next.customers.length === 0
    && next.tables.every((table) => table.status === "empty")
    && next.barista.actionQueue.length === 0
    && next.barista.inventory.every((slot) => slot === null);
  if (next.score >= next.goalScore && fullyServed) next.status = "won";
  else if (next.angry >= MAX_ANGRY || next.elapsedMs >= next.timeLimitMs) next.status = "lost";
  return { state: next, events };
}

function advanceCustomers(state: LevelState, dt: number, events: string[]): void {
  state.customers = state.customers.filter((customer) => {
    if (customer.status === "queued" || customer.status === "readyToOrder" || customer.status === "waitingForCheck") {
      customer.patienceMs = Math.max(0, customer.patienceMs - dt);
      if (customer.patienceMs === 0) {
        state.angry++;
        if (customer.tableIndex !== null) {
          const table = state.tables[customer.tableIndex];
          table.customerId = null;
          table.status = "empty";
          table.dirtyCups = 0;
        }
        if (state.selectedCustomerId === customer.id) state.selectedCustomerId = null;
        state.kitchenQueue = state.kitchenQueue.filter((id) => id !== customer.id);
        events.push(`${customer.name} se fue indignado sin pagar.`);
        return false;
      }
    }

    if (customer.status === "spawning" || customer.status === "walkingToTable" || customer.status === "reading" || customer.status === "drinking" || customer.status === "exiting") {
      customer.phaseTimerMs = Math.max(0, customer.phaseTimerMs - dt);
      if (customer.phaseTimerMs === 0) {
        if (customer.status === "spawning") {
          customer.status = "queued";
          events.push(`${customer.name} llegó a la fila. Elegí su mesa.`);
        } else if (customer.status === "walkingToTable") {
          customer.status = "reading";
          customer.phaseTimerMs = state.menuReadMs;
          events.push(`${customer.name} ya está en su mesa y lee el menú.`);
        } else if (customer.status === "reading") {
          customer.status = "readyToOrder";
          events.push(`${customer.name} cerró el menú. Está listo para ordenar.`);
        } else if (customer.status === "drinking") {
          customer.status = "waitingForCheck";
          customer.patienceMs = customer.maxPatienceMs;
          events.push(`${customer.name} terminó el café y pidió la cuenta.`);
        } else {
          return false;
        }
      }
    }
    return true;
  });
}

function advanceKitchen(state: LevelState, dt: number, events: string[]): void {
  const currentId = state.kitchenQueue[0];
  if (!currentId) return;
  const customer = state.customers.find((entry) => entry.id === currentId);
  if (!customer) {
    state.kitchenQueue.shift();
    state.cookingProgressMs = 0;
    return;
  }
  state.cookingProgressMs += dt;
  const prepTime = customer.order === "cafe" ? state.brewTimeMs : state.brewTimeMs + 3000;
  if (state.cookingProgressMs >= prepTime) {
    customer.status = "ready";
    state.kitchenQueue.shift();
    state.cookingProgressMs = 0;
    events.push(`¡Ding! ${customer.name}: pedido listo en el mostrador.`);
  }
}

function advanceBarista(state: LevelState, dt: number, events: string[]): void {
  const barista = state.barista;
  const current = barista.actionQueue[0];
  if (!current) {
    barista.path = [];
    return;
  }
  if (barista.interactionMs > 0) {
    barista.interactionMs = Math.max(0, barista.interactionMs - dt);
    if (barista.interactionMs === 0) {
      const completed = barista.actionQueue.shift()!;
      executeAction(state, completed, events);
      const following = barista.actionQueue[0];
      barista.path = following ? findWalkPath(barista.position, following.target, state.tables.length) : [];
    }
    return;
  }
  if (barista.path.length === 0) barista.path = findWalkPath(barista.position, current.target, state.tables.length);
  let movement = (barista.speed * dt) / 1000;
  while (movement > 0 && barista.path.length > 0) {
    const point = barista.path[0];
    const dx = point.x - barista.position.x;
    const dz = point.z - barista.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= movement + 0.0001) {
      barista.position = { ...point };
      barista.path.shift();
      movement -= distance;
    } else {
      barista.position = { x: barista.position.x + (dx / distance) * movement, z: barista.position.z + (dz / distance) * movement };
      movement = 0;
    }
  }
  if (barista.path.length === 0) barista.interactionMs = INTERACTION_TIME_MS;
}

function executeAction(state: LevelState, action: BaristaAction, events: string[]): void {
  const customer = action.customerId ? state.customers.find((entry) => entry.id === action.customerId) : undefined;
  const table = action.tableIndex === undefined ? undefined : state.tables[action.tableIndex];
  switch (action.type) {
    case "takeOrder":
      if (!customer || customer.status !== "readyToOrder") { events.push("La mesa cambió de estado antes de tomar el pedido."); return; }
      customer.status = "cooking";
      state.kitchenQueue.push(customer.id);
      chainAction(state, action.type);
      events.push(`Pedido tomado: ${customer.name}. La máquina ya está trabajando.`);
      return;
    case "pickupCoffee": {
      if (!customer || customer.status !== "ready") { events.push("El café ya no está disponible en el mostrador."); return; }
      const slot = state.barista.inventory.findIndex((entry) => entry === null);
      if (slot < 0) { events.push("Manos llenas. El pedido sigue esperando en el mostrador."); return; }
      state.barista.inventory[slot] = { kind: "coffee", customerId: customer.id, tableIndex: customer.tableIndex! };
      customer.status = "pickedUp";
      state.lastComboAction = null;
      state.combo = 0;
      events.push(`Retiraste el pedido de ${customer.name}. Lleválo a su mesa.`);
      return;
    }
    case "serveCoffee": {
      if (!customer || customer.status !== "pickedUp") { events.push("Ese café ya no puede servirse a esa mesa."); return; }
      const slot = state.barista.inventory.findIndex((entry) => entry?.kind === "coffee" && entry.customerId === customer.id);
      if (slot < 0) { events.push("No llevás el café de esa mesa."); return; }
      state.barista.inventory[slot] = null;
      customer.status = "drinking";
      customer.phaseTimerMs = state.consumeTimeMs;
      chainAction(state, action.type);
      events.push(`¡Servido! ${customer.name} disfruta su café (${state.consumeTimeMs / 1000}s).`);
      return;
    }
    case "collectCheck": {
      if (!customer || customer.status !== "waitingForCheck" || !table) { events.push("La cuenta ya no está pendiente en esa mesa."); return; }
      chainAction(state, action.type);
      const patienceBonus = 1 + patienceRatio(customer) * 0.5;
      const earned = Math.round(state.basePrice * customer.groupSize * patienceBonus * comboMultiplier(state.combo) * (customer.order === "toast" ? 1.25 : 1));
      state.cash += earned;
      state.score += earned;
      state.served += customer.groupSize;
      customer.status = "exiting";
      customer.phaseTimerMs = 700;
      table.customerId = null;
      table.status = "dirty";
      table.dirtyCups = customer.groupSize;
      events.push(`Cuenta cobrada: +${earned} monedas. La mesa quedó sucia.`);
      return;
    }
    case "cleanTable": {
      if (!table || table.status !== "dirty") { events.push("La mesa ya no necesita limpieza."); return; }
      const slot = state.barista.inventory.findIndex((entry) => entry === null);
      if (slot < 0) { events.push("Manos llenas. Vaciá las tazas en el fregadero primero."); return; }
      state.barista.inventory[slot] = { kind: "dirtyCups", tableIndex: table.index };
      table.status = "empty";
      table.dirtyCups = 0;
      chainAction(state, action.type);
      events.push(`Mesa ${table.index + 1} limpia. Las tazas ocupan una mano.`);
      return;
    }
    case "discardCups": {
      const slot = state.barista.inventory.findIndex((entry) => entry?.kind === "dirtyCups");
      if (slot < 0) { events.push("No llevás tazas sucias para descartar."); return; }
      state.barista.inventory[slot] = null;
      state.lastComboAction = null;
      state.combo = 0;
      events.push("Tazas descartadas. Manos libres, seguimos.");
    }
  }
}

function chainAction(state: LevelState, type: BaristaActionType): void {
  if (state.lastComboAction === type && state.comboTimerMs > 0) state.combo++;
  else state.combo = 1;
  state.lastComboAction = type;
  state.comboTimerMs = COMBO_WINDOW_MS;
}

function actionTarget(type: BaristaActionType, tableIndex?: number): Point2D | null {
  if (type === "pickupCoffee") return PICKUP_COUNTER_NODE;
  if (type === "discardCups") return TRASH_SINK_NODE;
  if (tableIndex !== undefined) return TABLE_APPROACH_POSITIONS[tableIndex] ?? null;
  return null;
}

function actionLabel(type: BaristaActionType): string {
  return ({
    takeOrder: "Tomar pedido",
    pickupCoffee: "Retirar café",
    serveCoffee: "Servir café",
    collectCheck: "Cobrar cuenta",
    cleanTable: "Limpiar mesa",
    discardCups: "Vaciar tazas",
  })[type];
}

function spawn(state: LevelState, entry: SpawnEntry): Customer {
  const customer: Customer = {
    id: `c${state.nextId++}`,
    name: entry.name,
    order: entry.order,
    status: "spawning",
    tableIndex: null,
    groupSize: entry.groupSize,
    patienceMs: QUEUE_PATIENCE_MS,
    maxPatienceMs: CUSTOMER_PATIENCE_MS,
    phaseTimerMs: 900,
  };
  state.customers.push(customer);
  return customer;
}

function clone(state: LevelState): LevelState {
  return {
    ...state,
    tables: state.tables.map((table) => ({ ...table })),
    customers: state.customers.map((customer) => ({ ...customer })),
    selectedCustomerId: state.selectedCustomerId,
    spawnQueue: state.spawnQueue.map((entry) => ({ ...entry })),
    kitchenQueue: [...state.kitchenQueue],
    barista: {
      ...state.barista,
      position: { ...state.barista.position },
      path: state.barista.path.map((point) => ({ ...point })),
      actionQueue: state.barista.actionQueue.map((action) => ({ ...action, target: { ...action.target } })),
      inventory: state.barista.inventory.map((item) => item ? { ...item } : null) as [InventoryItem | null, InventoryItem | null],
    },
  };
}

function fail(state: LevelState, message: string): { state: LevelState; result: ActionResult } {
  return { state, result: { ok: false, message, tone: "bad" } };
}
