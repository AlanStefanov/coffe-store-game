import { DynamoDBClient, CreateTableCommand, DescribeTableCommand } from "@aws-sdk/client-dynamodb";
import { fromIni } from "@aws-sdk/credential-providers";

const TABLE_NAME = process.env.RANKING_TABLE || "cafe-dash-ranking";
const REGION = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1";
const ENDPOINT = process.env.DYNAMODB_ENDPOINT;
const MODE = process.env.RANKING_MODE || "aws";
const PROFILE = process.env.AWS_PROFILE || "cafe-dash-dev";

function makeClient() {
  const base = {
    region: REGION,
    endpoint: MODE === "local" ? (ENDPOINT || "http://localhost:8000") : ENDPOINT,
  };
  if (MODE === "local") {
    base.credentials = { accessKeyId: "local", secretAccessKey: "local" };
  } else {
    base.credentials = fromIni({ profile: PROFILE });
  }
  return new DynamoDBClient(base);
}

async function main() {
  const client = makeClient();
  try {
    const desc = await client.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
    console.log(`Tabla ya existe: ${TABLE_NAME} (status=${desc.Table?.TableStatus})`);
    return;
  } catch (err) {
    if (err?.name !== "ResourceNotFoundException") throw err;
  }

  console.log(`Creando tabla ${TABLE_NAME} (mode=${MODE}, region=${REGION})...`);
  await client.send(
    new CreateTableCommand({
      TableName: TABLE_NAME,
      BillingMode: "PAY_PER_REQUEST",
      AttributeDefinitions: [
        { AttributeName: "pk", AttributeType: "S" },
        { AttributeName: "sk", AttributeType: "S" },
        { AttributeName: "gsi1pk", AttributeType: "S" },
        { AttributeName: "gsi1sk", AttributeType: "S" },
      ],
      KeySchema: [
        { AttributeName: "pk", KeyType: "HASH" },
        { AttributeName: "sk", KeyType: "RANGE" },
      ],
      GlobalSecondaryIndexes: [
        {
          IndexName: "GSI1",
          KeySchema: [
            { AttributeName: "gsi1pk", KeyType: "HASH" },
            { AttributeName: "gsi1sk", KeyType: "RANGE" },
          ],
          Projection: {
            ProjectionType: "INCLUDE",
            NonKeyAttributes: ["playerId", "displayName", "score", "cafeReached", "levelReached", "createdAt", "runId", "schemaVersion"],
          },
        },
      ],
    }),
  );
  console.log("Tabla creada.");
}

main().catch((err) => {
  console.error("Error creando tabla:", err?.name || err?.message || err);
  process.exit(1);
});
