import crypto from "node:crypto";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import {
  assertConfig,
  formatError,
  isMain,
  logConfig,
  makeClient,
  parseIntegerOption,
  readConfig,
} from "./config.mjs";
import {
  MAX_SCORE,
  buildProfileItem,
  buildRunItem,
  sanitizeDisplayName,
  validateSeedRun,
} from "./ranking-contract.mjs";

const id = (prefix) => `${prefix}_${crypto.randomUUID()}`;

function readSeedInput(env) {
  const displayName = sanitizeDisplayName(String(env.SEED_NAME ?? "BaristaDePrueba"));
  const score = parseIntegerOption(env.SEED_SCORE, "SEED_SCORE", { defaultValue: 1337, min: 0, max: MAX_SCORE });
  if (score.error) return { error: score.error };

  const cafe = parseIntegerOption(env.SEED_CAFE_REACHED, "SEED_CAFE_REACHED", { defaultValue: 1, min: 1, max: 4 });
  if (cafe.error) return { error: cafe.error };
  const level = parseIntegerOption(env.SEED_LEVEL_REACHED, "SEED_LEVEL_REACHED", { defaultValue: 1, min: 1, max: 5 });
  if (level.error) return { error: level.error };
  const duration = parseIntegerOption(env.SEED_DURATION_MS, "SEED_DURATION_MS", {
    defaultValue: 42000,
    min: 0,
    max: 1000 * 60 * 60,
  });
  if (duration.error) return { error: duration.error };

  const input = {
    playerId: String(env.SEED_PLAYER_ID ?? id("p")),
    runId: String(env.SEED_RUN_ID ?? id("r")),
    displayName,
    score: score.value,
    cafeReached: cafe.value,
    levelReached: level.value,
    durationMs: duration.value,
    createdAt: String(env.SEED_CREATED_AT ?? new Date().toISOString()),
  };
  const validationError = validateSeedRun(input);
  return validationError ? { error: validationError } : { input };
}

async function main() {
  const config = readConfig();
  assertConfig(config);
  const { input, error } = readSeedInput(process.env);
  if (error) throw new Error(error);

  const doc = makeClient(config);
  logConfig(config);

  const profile = { ...buildProfileItem(input), bestScore: input.score };
  const run = buildRunItem(input);

  await doc.send(new PutCommand({ TableName: config.table, Item: profile }));
  await doc.send(new PutCommand({ TableName: config.table, Item: run }));

  console.log("[ranking-ddb] Seed OK: PROFILE + RUN escritos.");
  console.log(
    JSON.stringify(
      {
        table: config.table,
        mode: config.mode,
        playerId: input.playerId,
        runId: input.runId,
        displayName: input.displayName,
        score: input.score,
        createdAt: input.createdAt,
      },
      null,
      2,
    ),
  );
}

export { main, readSeedInput };

if (isMain(import.meta.url)) {
  main().catch((err) => {
    console.error(formatError(err, readConfig(), "seed"));
    process.exit(1);
  });
}
