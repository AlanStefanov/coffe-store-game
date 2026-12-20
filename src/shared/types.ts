export type SceneName = "intro" | "name-entry" | "menu" | "level" | "results";

export interface PlayerProfile {
  playerId: string;
  displayName: string;
  createdAt: string;
}

export interface RunResult {
  runId: string;
  playerId: string;
  displayName: string;
  score: number;
  cafeReached: number;
  levelReached: number;
  durationMs: number;
  createdAt: string;
}
