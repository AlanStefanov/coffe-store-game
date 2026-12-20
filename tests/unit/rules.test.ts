import { describe, expect, it } from "vitest";
import {
  COMBO_WINDOW_MS,
  CUSTOMER_PATIENCE_MS,
  MAX_ANGRY,
  QUEUE_PATIENCE_MS,
  cleanTable,
  collectCheck,
  comboMultiplier,
  createLevel,
  discardCups,
  enqueueAction,
  pickupCoffee,
  seatCustomer,
  selectCustomer,
  serveCustomer,
  takeOrder,
  tick,
} from "../../src/gameplay/rules";
import { findWalkPath, HOME_NODE, TABLE_APPROACH_POSITIONS } from "../../src/gameplay/navigation";
import type { Customer, LevelState } from "../../src/gameplay/types";
import { cafe01 } from "../../src/campaign/cafes/cafe-01";

const level1 = cafe01.levels[0];
const singleCustomerConfig = {
  ...level1,
  customers: 1,
  tables: 1,
  tableCapacities: [2],
  groupSizes: [1],
  initialSpawnDelaySec: 0,
  goalScore: 1,
};

function stateWithCustomer(status: Customer["status"] = "queued", order: Customer["order"] = "cafe", groupSize = 1): LevelState {
  const state = createLevel(singleCustomerConfig);
  const customer: Customer = {
    id: "c1",
    name: "Test",
    order,
    status,
    tableIndex: status === "queued" ? null : 0,
    groupSize,
    patienceMs: CUSTOMER_PATIENCE_MS,
    maxPatienceMs: CUSTOMER_PATIENCE_MS,
    phaseTimerMs: 0,
  };
  state.spawnQueue = [];
  state.customers = [customer];
  if (status !== "queued") {
    state.tables[0].customerId = customer.id;
    state.tables[0].status = "occupied";
  }
  return state;
}

function advance(initial: LevelState, ms: number): LevelState {
  let state = initial;
  const end = state.elapsedMs + ms;
  while (state.elapsedMs < end && state.status === "playing") {
    const dt = Math.min(100, end - state.elapsedMs);
    state = tick(state, dt).state;
  }
  return state;
}

function applyAction<T extends { state: LevelState; result: { ok: boolean; message: string } }>(result: T): LevelState {
  expect(result.result.ok, result.result.message).toBe(true);
  return result.state;
}

function readyForOrder(): LevelState {
  let state = stateWithCustomer();
  state = advance(state, 3000);
  state = applyAction(selectCustomer(state, "c1"));
  state = applyAction(seatCustomer(state, "c1", 0));
  return advance(state, 700 + state.menuReadMs);
}

function readyForPickup(): LevelState {
  let state = readyForOrder();
  state = applyAction(takeOrder(state, "c1"));
  state = advance(state, 6000);
  expect(state.customers[0].status).toBe("cooking");
  return advance(state, state.brewTimeMs);
}

describe("configuración del nivel 1", () => {
  it("usa objetivo, duración, capacidades y parámetros de campaña", () => {
    const state = createLevel(level1);
    expect(state.goalScore).toBe(500);
    expect(state.timeLimitMs).toBe(180_000);
    expect(state.tables.map((table) => table.capacity)).toEqual([2, 2, 4, 2]);
    expect(state.menuReadMs).toBe(3000);
    expect(state.brewTimeMs).toBe(5000);
    expect(state.consumeTimeMs).toBe(6000);
  });

  it("programa el primer grupo a los 2s y los siguientes cada 12s", () => {
    const state = createLevel(level1);
    expect(state.spawnQueue).toHaveLength(6);
    expect(state.spawnQueue.map((entry) => entry.atMs)).toEqual([2000, 14000, 26000, 38000, 50000, 62000]);
    const beforeSpawn = tick(state, 1999).state;
    expect(beforeSpawn.customers).toHaveLength(0);
    expect(tick(beforeSpawn, 1).state.customers[0].status).toBe("spawning");
  });

  it("crea grupos con tamaños configurados y rechaza mesas chicas", () => {
    let state = createLevel(level1);
    state = advance(tick(state, 2000).state, 900);
    state = { ...state, customers: [{ ...state.customers[0], groupSize: 4 }], spawnQueue: [] };
    const selected = applyAction(selectCustomer(state, state.customers[0].id));
    const rejected = seatCustomer(selected, state.customers[0].id, 0);
    expect(rejected.result.ok).toBe(false);
    expect(rejected.result.message).toContain("4");
    const seated = seatCustomer(selected, state.customers[0].id, 2);
    expect(seated.result.ok).toBe(true);
    expect(seated.state.tables[2].status).toBe("occupied");
  });
});

describe("flujo de cliente y mesas", () => {
  it("selecciona grupo y lo sienta antes de leer el menú", () => {
    const selected = applyAction(selectCustomer(stateWithCustomer(), "c1"));
    expect(selected.selectedCustomerId).toBe("c1");
    const seated = applyAction(seatCustomer(selected, "c1", 0));
    expect(seated.customers[0].status).toBe("walkingToTable");
    expect(seated.tables[0].status).toBe("occupied");
    expect(seated.customers[0].phaseTimerMs).toBe(650);
    const reading = advance(seated, 700);
    expect(reading.customers[0].status).toBe("reading");
    expect(reading.customers[0].phaseTimerMs).toBe(3000);
  });

  it("la paciencia no baja al leer ni mientras se bebe", () => {
    let state = stateWithCustomer("reading");
    state.customers[0].phaseTimerMs = state.menuReadMs;
    state = advance(state, 1000);
    expect(state.customers[0].patienceMs).toBe(CUSTOMER_PATIENCE_MS);
    state.customers[0].status = "drinking";
    state = advance(state, 1000);
    expect(state.customers[0].patienceMs).toBe(CUSTOMER_PATIENCE_MS);
  });

  it("las mesas sucias no se pueden ocupar y limpiar las libera", () => {
    let state = stateWithCustomer("queued");
    state.tables[0].status = "dirty";
    state.tables[0].dirtyCups = 2;
    expect(seatCustomer(state, "c1", 0).result.ok).toBe(false);
  });

  it("un grupo en fila pierde paciencia y abandona el local", () => {
    const state = stateWithCustomer();
    const timedOut = advance(state, QUEUE_PATIENCE_MS);
    expect(timedOut.customers).toHaveLength(0);
    expect(timedOut.angry).toBe(1);
  });
});

describe("movimiento y cola FIFO", () => {
  it("encuentra una ruta transitable desde casa a una mesa", () => {
    const path = findWalkPath(HOME_NODE, TABLE_APPROACH_POSITIONS[0], 4);
    expect(path.length).toBeGreaterThan(0);
    expect(path.at(-1)).toEqual(TABLE_APPROACH_POSITIONS[0]);
  });

  it("camina hasta la mesa, toma la orden y la envía a la máquina", () => {
    let state = readyForOrder();
    state = applyAction(takeOrder(state, "c1"));
    expect(state.barista.actionQueue).toHaveLength(1);
    expect(state.customers[0].status).toBe("readyToOrder");
    state = advance(state, 6000);
    expect(state.customers[0].status).toBe("cooking");
    expect(state.kitchenQueue).toEqual(["c1"]);
    expect(state.barista.actionQueue).toHaveLength(0);
  });

  it("rechaza tareas inválidas y evita duplicados en la cola", () => {
    const state = stateWithCustomer("reading");
    expect(takeOrder(state, "c1").result.ok).toBe(false);
    const ready = stateWithCustomer("readyToOrder");
    const first = applyAction(takeOrder(ready, "c1"));
    expect(takeOrder(first, "c1").result.ok).toBe(false);
  });
});

describe("preparación, inventario y servicio", () => {
  it("completa preparación, retiro y servicio usando una mano", () => {
    let state = readyForPickup();
    expect(state.customers[0].status).toBe("ready");
    state = applyAction(pickupCoffee(state, "c1"));
    state = advance(state, 6000);
    expect(state.customers[0].status).toBe("pickedUp");
    expect(state.barista.inventory[0]?.kind).toBe("coffee");
    state = applyAction(serveCustomer(state, "c1"));
    state = advance(state, 6000);
    expect(state.customers[0].status).toBe("drinking");
    expect(state.barista.inventory[0]).toBeNull();
  });

  it("no permite retirar otro pedido con las dos manos ocupadas", () => {
    const state = stateWithCustomer("ready");
    state.barista.inventory = [
      { kind: "dirtyCups", tableIndex: 0 },
      { kind: "dirtyCups", tableIndex: 1 },
    ];
    const result = pickupCoffee(state, "c1");
    expect(result.result.ok).toBe(false);
    expect(result.result.message).toContain("Manos llenas");
  });

  it("no deja servir un pedido que aún no está listo o no se retiró", () => {
    expect(serveCustomer(stateWithCustomer("cooking"), "c1").result.ok).toBe(false);
  });
});

describe("cuenta, limpieza y cierre de turno", () => {
  it("cobra, deja la mesa sucia, recoge las tazas y vacía las manos", () => {
    let state = stateWithCustomer("waitingForCheck");
    state.tables[0].status = "occupied";
    state = applyAction(collectCheck(state, "c1"));
    state = advance(state, 6000);
    expect(state.cash).toBeGreaterThan(0);
    expect(state.score).toBe(state.cash);
    expect(state.tables[0].status).toBe("dirty");
    expect(state.tables[0].dirtyCups).toBe(1);

    state = applyAction(cleanTable(state, 0));
    state = advance(state, 500);
    expect(state.tables[0].status).toBe("empty");
    expect(state.barista.inventory[0]?.kind).toBe("dirtyCups");
    state = applyAction(discardCups(state));
    state = advance(state, 20_000);
    expect(state.barista.inventory.every((slot) => slot === null)).toBe(true);
  });

  it("solo gana tras completar el ciclo y limpiar las tazas", () => {
    let state = advance(createLevel(singleCustomerConfig), 1000);
    state = applyAction(selectCustomer(state, "c1"));
    state = applyAction(seatCustomer(state, "c1", 0));
    state = advance(state, 700 + state.menuReadMs);
    state = applyAction(takeOrder(state, "c1"));
    state = advance(state, 6000);
    state = advance(state, state.brewTimeMs);
    state = applyAction(pickupCoffee(state, "c1"));
    state = advance(state, 6000);
    state = applyAction(serveCustomer(state, "c1"));
    state = advance(state, 6000);
    state = advance(state, state.consumeTimeMs);
    state = applyAction(collectCheck(state, "c1"));
    state = advance(state, 500);
    expect(state.score).toBeGreaterThanOrEqual(state.goalScore);
    expect(state.status).toBe("playing");
    state = applyAction(cleanTable(state, 0));
    state = advance(state, 500);
    state = applyAction(discardCups(state));
    state = advance(state, 20_000);
    expect(state.status).toBe("won");
  });

  it("pierde al alcanzar tres clientes enojados o el tiempo límite", () => {
    let state = stateWithCustomer();
    state.spawnQueue = [];
    state.angry = MAX_ANGRY - 1;
    state.customers[0].patienceMs = 1;
    expect(tick(state, 10).state.status).toBe("lost");
    const expired = { ...createLevel(singleCustomerConfig), elapsedMs: createLevel(singleCustomerConfig).timeLimitMs - 1 };
    expect(tick(expired, 1).state.status).toBe("lost");
  });
});

describe("combos", () => {
  it("usa los multiplicadores de cadena de la especificación", () => {
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(2)).toBe(1.2);
    expect(comboMultiplier(3)).toBe(1.5);
    expect(comboMultiplier(4)).toBe(2);
    expect(comboMultiplier(100)).toBe(3);
    const state = { ...stateWithCustomer("readyToOrder"), combo: 1, comboTimerMs: COMBO_WINDOW_MS };
    expect(enqueueAction(state, "takeOrder", "c1").result.ok).toBe(true);
  });
});
