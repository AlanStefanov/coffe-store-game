import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { fromIni } from "@aws-sdk/credential-providers";
import crypto from "node:crypto";

const TABLE_NAME = process.env.RANKING_TABLE || "cafe-dash-ranking";
const REGION = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1";
const ENDPOINT = process.env.DYNAMODB_ENDPOINT;
const MODE = (process.env.RANKING_MODE || "aws").toLowerCase();
const PROFILE = process.env.AWS_PROFILE || "cafe-dash-dev";
const LOCAL_ENDPOINT = ENDPOINT || "http://localhost:8000";

function assertConfig() {
  if (!["aws", "local"].includes(MODE)) {
    throw new Error(`RANKING_MODE inválido: "${MODE}". Valores soportados: aws | local.`);
  }
  if (!TABLE_NAME?.trim()) throw new Error("RANKING_TABLE inválido.");
  if (!REGION?.trim()) throw new Error("AWS_REGION/AWS_DEFAULT_REGION inválido.");
}

function makeClient() {
  assertConfig();
  const base = { region: REGION };
  if (MODE === "local") {
    base.endpoint = LOCAL_ENDPOINT;
    base.credentials = { accessKeyId: "local", secretAccessKey: "local" };
  } else {
    base.credentials = fromIni({ profile: PROFILE });
    if (ENDPOINT) base.endpoint = ENDPOINT;
  }
  console.log(
    `[ranking-ddb] mode=${MODE} table=${TABLE_NAME} region=${REGION}` +
      (MODE === "local" ? ` endpoint=${LOCAL_ENDPOINT}` : ` profile=${PROFILE}`),
  );
  return DynamoDBDocumentClient.from(new DynamoDBClient(base), { marshallOptions: { removeUndefinedValues: true } });
}

const id = (p) => `${p}_${crypto.randomUUID()}`;
const nowIso = () => new Date().toISOString();
const padScore = (score) => {
  const max = 9_999_999_999;
  return String(max - Math.max(0, Math.min(max, Math.floor(score)))).padStart(10, "0");
};

async function main() {
  const doc = makeClient();
  const playerId = process.env.SEED_PLAYER_ID || id("p");
  const runId = process.env.SEED_RUN_ID || id("r");
  const displayName = process.env.SEED_NAME || "BaristaDePrueba";
  const score = Number(process.env.SEED_SCORE || 1337);
  const createdAt = nowIso();
  const invScore = padScore(score);

  const profile = {
    pk: `PLAYER#${playerId}`,
    sk: "PROFILE",
    entityType: "PROFILE",
    playerId,
    displayName,
    displayNameNorm: displayName.toLowerCase(),
    createdAt,
    updatedAt: createdAt,
    bestScore: score,
    schemaVersion: 1,
  };

  const run = {
    pk: `PLAYER#${playerId}`,
    sk: `RUN#${createdAt}#${runId}`,
    entityType: "RUN",
    playerId,
    runId,
    displayName,
    score,
    invScore,
    cafeReached: 1,
    levelReached: 1,
    durationMs: 42000,
    createdAt,
    schemaVersion: 1,
    gsi1pk: "LB#v1",
    gsi1sk: `SCORE#${invScore}#${createdAt}#${runId}`,
  };

  await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: profile }));
  await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: run }));
  console.log("Seed OK");
  console.log(JSON.stringify({ table: TABLE_NAME, mode: MODE, playerId, runId, score }, null, 2));
}

main().catch((err) => {
  console.error("Error en seed:", err?.name || err?.message || err);
  process.exit(1);
});
