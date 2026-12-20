import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { fromIni } from "@aws-sdk/credential-providers";

const TABLE_NAME = process.env.RANKING_TABLE || "cafe-dash-ranking";
const REGION = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1";
const ENDPOINT = process.env.DYNAMODB_ENDPOINT;
const MODE = (process.env.RANKING_MODE || "aws").toLowerCase();
const PROFILE = process.env.AWS_PROFILE || "cafe-dash-dev";
const LOCAL_ENDPOINT = ENDPOINT || "http://localhost:8000";
const LIMIT = Number(process.env.LIMIT || 10);

function assertConfig() {
  if (!["aws", "local"].includes(MODE)) {
    throw new Error(`RANKING_MODE inválido: "${MODE}". Valores soportados: aws | local.`);
  }
  if (!TABLE_NAME?.trim()) throw new Error("RANKING_TABLE inválido.");
  if (!REGION?.trim()) throw new Error("AWS_REGION/AWS_DEFAULT_REGION inválido.");
  if (!Number.isInteger(LIMIT) || LIMIT < 1 || LIMIT > 100) {
    throw new Error("LIMIT inválido: usar entero entre 1 y 100.");
  }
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
  return DynamoDBDocumentClient.from(new DynamoDBClient(base));
}

async function main() {
  const doc = makeClient();
  const res = await doc.send(new QueryCommand({
    TableName: TABLE_NAME,
    IndexName: "GSI1",
    KeyConditionExpression: "gsi1pk = :pk",
    ExpressionAttributeValues: { ":pk": "LB#v1" },
    ScanIndexForward: true,
    Limit: LIMIT,
  }));
  const items = (res.Items || []).map((it, i) => ({
    rank: i + 1,
    displayName: it.displayName,
    score: it.score,
    cafeReached: it.cafeReached,
    levelReached: it.levelReached,
    createdAt: it.createdAt,
    runId: it.runId,
  }));
  console.log(`Top ${items.length} (${TABLE_NAME}, mode=${MODE})`);
  console.table(items);
}

main().catch((err) => {
  console.error("Error leyendo ranking:", err?.name || err?.message || err);
  process.exit(1);
});
