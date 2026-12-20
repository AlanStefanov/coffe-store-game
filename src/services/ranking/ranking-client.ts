import type { PlayerProfile, RunResult } from "../../shared/types";

export interface LeaderboardEntry {
  playerId: string;
  displayName: string;
  score: number;
  cafeReached: number;
  levelReached: number;
  createdAt: string;
  runId: string;
}

export interface RankingClient {
  upsertProfile(profile: PlayerProfile): Promise<void>;
  submitRun(run: RunResult): Promise<void>;
  getTopScores(limit?: number): Promise<LeaderboardEntry[]>;
}

export class MemoryRankingClient implements RankingClient {
  private profiles = new Map<string, PlayerProfile>();
  private runs: RunResult[] = [];

  async upsertProfile(profile: PlayerProfile): Promise<void> {
    this.profiles.set(profile.playerId, profile);
  }

  async submitRun(run: RunResult): Promise<void> {
    if (!this.runs.find((r) => r.runId === run.runId)) this.runs.push(run);
  }

  async getTopScores(limit = 10): Promise<LeaderboardEntry[]> {
    return [...this.runs]
      .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
      .slice(0, limit)
      .map((r) => ({
        playerId: r.playerId,
        displayName: r.displayName,
        score: r.score,
        cafeReached: r.cafeReached,
        levelReached: r.levelReached,
        createdAt: r.createdAt,
        runId: r.runId,
      }));
  }
}
