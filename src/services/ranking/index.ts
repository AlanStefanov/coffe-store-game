import { MemoryRankingClient, type LeaderboardEntry, type RankingClient } from "./ranking-client";

export type { LeaderboardEntry, RankingClient };

/**
 * Hito 1 (MVP): ranking en memoria en el navegador.
 * El contrato/IO real de DynamoDB vive en tools/dynamodb/*.mjs usando ~/.aws (perfil).
 * En v2 esto se reemplaza por API backend (sin credenciales en cliente) / auth Google.
 */
export async function createRankingClient(): Promise<RankingClient> {
  return new MemoryRankingClient();
}
