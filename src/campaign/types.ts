export interface LevelConfig {
  cafeId: number;
  level: number;
  goalScore: number;
  customers: number;
  timeLimitSec: number;
  tables: number;
  initialSpawnDelaySec?: number;
  spawnIntervalSec?: number;
  tableCapacities?: number[];
  groupSizes?: number[];
  menuReadSec?: number;
  brewTimeSec?: number;
  consumeTimeSec?: number;
  basePrice?: number;
  hasPcStations: boolean;
  hasConsoles: boolean;
  joke: string;
}

export interface CafeConfig {
  id: number;
  name: string;
  theme: string;
  levels: LevelConfig[];
}
