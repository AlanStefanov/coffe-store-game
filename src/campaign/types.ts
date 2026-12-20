export interface LevelConfig {
  cafeId: number;
  level: number;
  goalScore: number;
  customers: number;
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
