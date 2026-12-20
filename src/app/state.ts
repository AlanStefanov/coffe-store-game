import type { PlayerProfile, RunResult, SceneName } from "../shared/types";

export interface GameState {
  scene: SceneName;
  profile: PlayerProfile | null;
  lastResult: RunResult | null;
}

export const gameState: GameState = {
  scene: "intro",
  profile: null,
  lastResult: null,
};

export function setScene(scene: SceneName): void {
  gameState.scene = scene;
}

export function setProfile(profile: PlayerProfile): void {
  gameState.profile = profile;
}

export function setLastResult(result: RunResult): void {
  gameState.lastResult = result;
}
