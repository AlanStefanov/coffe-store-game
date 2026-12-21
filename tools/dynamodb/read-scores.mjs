import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import {
  assertConfig,
  formatError,
  isMain,
  logConfig,
  makeClient,
  parseLimit,
  readConfig,
} from "./config.mjs";
import { LEADERBOARD_PK } from "./ranking-contract.mjs";

function parseOutput(raw) {
  const value = String(raw ?? "").trim().toLowerCase() || "table";
  if (!["table", "json"].includes(value)) throw new Error(`OUTPUT inválido: "${value}". Usá table o json.`);
  return value;
}

/** La GSI1 ordena por invScore ascendente = score descendente; el sort local desempata. */
function toEntries(items = []) {
  return items
    .map((it) => ({
      playerId: it.playerId ?? "—",
      displayName: it.displayName ?? "—",
      score: Number.isFinite(it.score) ? it.score : 0,
      cafeReached: it.cafeReached ?? "—",
      levelReached: it.levelReached ?? "—",
      createdAt: it.createdAt ?? "—",
      runId: it.runId ?? "—",
    }))
    .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt) || a.runId.localeCompare(b.runId))
    .map((entry, index) => ({ rank: index + 1, ...entry }));
}

async function main() {
  const config = readConfig();
  assertConfig(config);
  const limit = parseLimit(process.env.LIMIT);
  if (limit.error) throw new Error(limit.error);
  const output = parseOutput(process.env.OUTPUT);

  const doc = makeClient(config);
  logConfig(config);

  const res = await doc.send(
    new QueryCommand({
      TableName: config.table,
      IndexName: "GSI1",
      KeyConditionExpression: "gsi1pk = :pk",
      ExpressionAttributeValues: { ":pk": LEADERBOARD_PK },
      ScanIndexForward: true,
      Limit: limit.value,
    }),
  );

  const entries = toEntries(res.Items);
  if (entries.length === 0) {
    console.log(`[ranking-ddb] La tabla "${config.table}" no tiene runs en ${LEADERBOARD_PK} (top vacío).`);
    console.log("[ranking-ddb] Probá: `node tools/dynamodb/seed-score.mjs` con el mismo RANKING_MODE y volvé a leer.");
    return;
  }

  const header = `Top ${entries.length} (tabla=${config.table}, modo=${config.mode}, límite=${limit.value}, orden=score desc)`;
  if (output === "json") {
    console.log(JSON.stringify({ table: config.table, mode: config.mode, limit: limit.value, items: entries }, null, 2));
    return;
  }
  console.log(header);
  console.table(entries);
}

export { main, parseOutput, toEntries };

if (isMain(import.meta.url)) {
  main().catch((err) => {
    console.error(formatError(err, readConfig(), "lectura de ranking"));
    process.exit(1);
  });
}
