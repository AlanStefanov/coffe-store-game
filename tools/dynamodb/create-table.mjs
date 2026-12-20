import { CreateTableCommand, DescribeTableCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { fromIni } from "@aws-sdk/credential-providers";

const TABLE_NAME = process.env.RANKING_TABLE || "cafe-dash-ranking";
const REGION = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1";
const ENDPOINT = process.env.DYNAMODB_ENDPOINT;
const MODE = (process.env.RANKING_MODE || "aws").toLowerCase();
const PROFILE = process.env.AWS_PROFILE || "cafe-dash-dev";
const LOCAL_ENDPOINT = ENDPOINT || "http://localhost:8000";

const EXPECTED = {
  keySchema: [
    { AttributeName: "pk", KeyType: "HASH" },
    { AttributeName: "sk", KeyType: "RANGE" },
  ],
  gsi: {
    name: "GSI1",
    keySchema: [
      { AttributeName: "gsi1pk", KeyType: "HASH" },
      { AttributeName: "gsi1sk", KeyType: "RANGE" },
    ],
    projectionType: "INCLUDE",
    nonKeyAttributes: ["playerId", "displayName", "score", "cafeReached", "levelReached", "createdAt", "runId", "schemaVersion"],
  },
};

function assertConfig() {
  if (!["aws", "local"].includes(MODE)) {
    throw new Error(`RANKING_MODE inválido: "${MODE}". Valores soportados: aws | local.`);
  }
  if (!TABLE_NAME || !TABLE_NAME.trim()) {
    throw new Error("RANKING_TABLE inválido: el nombre de tabla no puede estar vacío.");
  }
  if (!REGION || !REGION.trim()) {
    throw new Error("AWS_REGION/AWS_DEFAULT_REGION inválido: la región no puede estar vacía.");
  }
  if (MODE === "local" && !LOCAL_ENDPOINT.trim()) {
    throw new Error("DYNAMODB_ENDPOINT inválido para modo local.");
  }
}

function makeClient() {
  const base = { region: REGION };
  if (MODE === "local") {
    // Credenciales dummy solo para DynamoDB Local; no son secretos reales.
    base.endpoint = LOCAL_ENDPOINT;
    base.credentials = { accessKeyId: "local", secretAccessKey: "local" };
  } else {
    base.credentials = fromIni({ profile: PROFILE });
    if (ENDPOINT) base.endpoint = ENDPOINT; // soporte opcional (tests/compat), no recomendado para AWS real
  }
  return new DynamoDBClient(base);
}

function logConfig() {
  console.log(
    `[ranking-ddb] mode=${MODE} table=${TABLE_NAME} region=${REGION}` +
      (MODE === "local" ? ` endpoint=${LOCAL_ENDPOINT}` : ` profile=${PROFILE}`),
  );
  if (MODE === "aws" && ENDPOINT) {
    console.log("[ranking-ddb] aviso: DYNAMODB_ENDPOINT está definido en modo aws (se usará tal cual).");
  }
}

function normalizeKeySchema(schema = []) {
  return schema.map((k) => ({ AttributeName: k.AttributeName, KeyType: k.KeyType }));
}

function sameKeySchema(actual = [], expected = []) {
  return JSON.stringify(normalizeKeySchema(actual)) === JSON.stringify(normalizeKeySchema(expected));
}

function findGsi(table) {
  return (table?.GlobalSecondaryIndexes || []).find((g) => g.IndexName === EXPECTED.gsi.name);
}

function logExistingTable(table) {
  const gsi = findGsi(table);
  const gsiStatus = gsi?.IndexStatus ? ` gsi=${EXPECTED.gsi.name}:${gsi.IndexStatus}` : ` gsi=${EXPECTED.gsi.name}:missing`;
  console.log(`[ranking-ddb] tabla ya existe: ${TABLE_NAME} (status=${table?.TableStatus || "UNKNOWN"}${gsiStatus})`);

  const warnings = [];
  if (!sameKeySchema(table?.KeySchema, EXPECTED.keySchema)) {
    warnings.push("KeySchema no coincide con el contrato esperado (pk HASH, sk RANGE).");
  }
  if (!gsi) {
    warnings.push(`No se encontró el índice ${EXPECTED.gsi.name}.`);
  } else {
    if (!sameKeySchema(gsi.KeySchema, EXPECTED.gsi.keySchema)) {
      warnings.push("KeySchema de GSI1 no coincide (gsi1pk HASH, gsi1sk RANGE).");
    }
    const projectionType = gsi.Projection?.ProjectionType;
    if (projectionType !== EXPECTED.gsi.projectionType) {
      warnings.push(`ProjectionType de GSI1 no coincide (esperado ${EXPECTED.gsi.projectionType}, actual ${projectionType || "N/A"}).`);
    }
  }
  for (const w of warnings) console.warn(`[ranking-ddb] aviso: ${w}`);
}

function buildCreateTableInput() {
  return {
    TableName: TABLE_NAME,
    BillingMode: "PAY_PER_REQUEST",
    AttributeDefinitions: [
      { AttributeName: "pk", AttributeType: "S" },
      { AttributeName: "sk", AttributeType: "S" },
      { AttributeName: "gsi1pk", AttributeType: "S" },
      { AttributeName: "gsi1sk", AttributeType: "S" },
    ],
    KeySchema: EXPECTED.keySchema,
    GlobalSecondaryIndexes: [
      {
        IndexName: EXPECTED.gsi.name,
        KeySchema: EXPECTED.gsi.keySchema,
        Projection: {
          ProjectionType: EXPECTED.gsi.projectionType,
          NonKeyAttributes: EXPECTED.gsi.nonKeyAttributes,
        },
      },
    ],
  };
}

async function main() {
  assertConfig();
  logConfig();
  const client = makeClient();

  try {
    const desc = await client.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
    logExistingTable(desc.Table);
    console.log("[ranking-ddb] no se realizaron cambios (idempotente).");
    return;
  } catch (err) {
    if (err?.name !== "ResourceNotFoundException") throw err;
  }

  console.log(`[ranking-ddb] creando tabla ${TABLE_NAME}...`);
  await client.send(new CreateTableCommand(buildCreateTableInput()));
  console.log("[ranking-ddb] tabla creada.");
  console.log("[ranking-ddb] contrato: pk(S)+sk(S), GSI1 gsi1pk/gsi1sk, PAY_PER_REQUEST, projection INCLUDE.");
}

main().catch((err) => {
  const message = err?.name === "CredentialsProviderError"
    ? "No se pudieron resolver credenciales AWS (revisá AWS_PROFILE/~/.aws)."
    : err?.message || String(err);
  console.error(`[ranking-ddb] error: ${err?.name || "Error"}: ${message}`);
  process.exit(1);
});
