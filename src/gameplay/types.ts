export type OrderKind = "cafe" | "toast";

export type CustomerStatus = "spawning" | "queued" | "walkingToTable" | "reading" | "readyToOrder" | "cooking" | "ready" | "pickedUp" | "drinking" | "waitingForCheck" | "exiting";

export type TableStatus = "empty" | "occupied" | "dirty";

export type BaristaActionType = "takeOrder" | "pickupCoffee" | "serveCoffee" | "collectCheck" | "cleanTable" | "discardCups";

export interface Point2D {
  x: number;
  z: number;
}

export interface InventoryItem {
  kind: "coffee" | "dirtyCups";
  customerId?: string;
  tableIndex: number;
}

export interface BaristaAction {
  id: string;
  type: BaristaActionType;
  customerId?: string;
  tableIndex?: number;
  target: Point2D;
}

export interface BaristaState {
  position: Point2D;
  path: Point2D[];
  actionQueue: BaristaAction[];
  interactionMs: number;
  speed: number;
  inventory: [InventoryItem | null, InventoryItem | null];
  nextActionId: number;
}

export interface Customer {
  id: string;
  name: string;
  order: OrderKind;
  status: CustomerStatus;
  tableIndex: number | null;
  groupSize: number;
  patienceMs: number;
  maxPatienceMs: number;
  phaseTimerMs: number;
}

export interface Table {
  index: number;
  customerId: string | null;
  capacity: number;
  status: TableStatus;
  dirtyCups: number;
}

export interface SpawnEntry {
  atMs: number;
  name: string;
  order: OrderKind;
  groupSize: number;
}

export interface LevelState {
  goalScore: number;
  timeLimitMs: number;
  elapsedMs: number;
  score: number;
  cash: number;
  served: number;
  angry: number;
  combo: number;
  comboTimerMs: number;
  status: "playing" | "won" | "lost";
  tables: Table[];
  customers: Customer[];
  selectedCustomerId: string | null;
  barista: BaristaState;
  spawnQueue: SpawnEntry[];
  kitchenQueue: string[];
  cookingProgressMs: number;
  lastComboAction: BaristaActionType | null;
  menuReadMs: number;
  brewTimeMs: number;
  consumeTimeMs: number;
  basePrice: number;
  nextId: number;
}

export interface ActionResult {
  ok: boolean;
  message: string;
  tone: "good" | "bad" | "neutral";
}
