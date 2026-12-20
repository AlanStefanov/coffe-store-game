export type RankingMode = "aws" | "local";

function readEnv(name: string): string | undefined {
  const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  if (viteEnv && name in viteEnv) return viteEnv[name];
  const g = globalThis as unknown as { process?: { env?: Record<string, string | undefined> } };
  return g.process?.env?.[name];
}

export const appConfig = {
  rankingMode: (readEnv("VITE_RANKING_MODE") ?? readEnv("RANKING_MODE") ?? "aws") as RankingMode,
  awsProfile: readEnv("VITE_AWS_PROFILE") ?? readEnv("AWS_PROFILE") ?? "cafe-dash-dev",
  awsRegion: readEnv("VITE_AWS_REGION") ?? readEnv("AWS_REGION") ?? "us-east-1",
  rankingTable: readEnv("VITE_RANKING_TABLE") ?? readEnv("RANKING_TABLE") ?? "cafe-dash-ranking",
  dynamodbEndpoint: readEnv("VITE_DYNAMODB_ENDPOINT") ?? readEnv("DYNAMODB_ENDPOINT") ?? "http://localhost:8000",
} as const;

export function isLocalRanking(): boolean {
  return appConfig.rankingMode === "local";
}
