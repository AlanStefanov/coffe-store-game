import { describe, expect, it } from "vitest";
import {
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  DISPLAY_NAME_PATTERN,
} from "../../src/shared/constants.ts";
import {
  LEADERBOARD_PK,
  MAX_SCORE,
  RANKING_SCHEMA_VERSION,
  buildProfileItem as buildModelProfileItem,
  buildRunItem as buildModelRunItem,
  normalizeDisplayName as normalizeModelDisplayName,
  padScore as padModelScore,
  sanitizeDisplayName as sanitizeModelDisplayName,
} from "../../src/services/ranking/ranking-model.ts";
import {
  LEADERBOARD_PK as TOOL_LEADERBOARD_PK,
  MAX_SCORE as TOOL_MAX_SCORE,
  RANKING_SCHEMA_VERSION as TOOL_SCHEMA_VERSION,
  DISPLAY_NAME_MAX as TOOL_NAME_MAX,
  DISPLAY_NAME_MIN as TOOL_NAME_MIN,
  DISPLAY_NAME_PATTERN as TOOL_NAME_PATTERN,
  buildProfileItem,
  buildRunItem,
  normalizeDisplayName,
  padScore,
  sanitizeDisplayName,
  validateSeedRun,
} from "../../tools/dynamodb/ranking-contract.mjs";
import {
  formatError,
  parseIntegerOption,
  parseLimit,
  readConfig,
  redact,
  safeEndpoint,
} from "../../tools/dynamodb/config.mjs";
import { readSeedInput } from "../../tools/dynamodb/seed-score.mjs";
import { parseOutput, toEntries } from "../../tools/dynamodb/read-scores.mjs";

const fixedRun = {
  playerId: "p_test",
  runId: "r_test",
  displayName: "  Barista   Pro  ",
  score: 1337,
  cafeReached: 2,
  levelReached: 3,
  durationMs: 42000,
  createdAt: "2026-12-21T12:00:00.000Z",
};

describe("espejo del contrato de ranking", () => {
  it("mantiene constantes y helpers iguales que ranking-model.ts", () => {
    expect(TOOL_SCHEMA_VERSION).toBe(RANKING_SCHEMA_VERSION);
    expect(TOOL_LEADERBOARD_PK).toBe(LEADERBOARD_PK);
    expect(TOOL_MAX_SCORE).toBe(MAX_SCORE);
    expect(TOOL_NAME_MIN).toBe(DISPLAY_NAME_MIN);
    expect(TOOL_NAME_MAX).toBe(DISPLAY_NAME_MAX);
    expect(TOOL_NAME_PATTERN.source).toBe(DISPLAY_NAME_PATTERN.source);
    expect(sanitizeDisplayName(fixedRun.displayName)).toBe(sanitizeModelDisplayName(fixedRun.displayName));
    expect(normalizeDisplayName(fixedRun.displayName)).toBe(normalizeModelDisplayName(fixedRun.displayName));
    expect(padScore(fixedRun.score)).toBe(padModelScore(fixedRun.score));
    expect(padScore(0)).toBe(padModelScore(0));
    expect(padScore(MAX_SCORE)).toBe(padModelScore(MAX_SCORE));
  });

  it("genera items PROFILE/RUN idénticos al modelo (incluye schemaVersion y GSI1)", () => {
    const profileInput = { playerId: fixedRun.playerId, displayName: fixedRun.displayName, createdAt: fixedRun.createdAt };
    expect(buildProfileItem(profileInput)).toEqual(buildModelProfileItem(profileInput));
    expect(buildRunItem(fixedRun)).toEqual(buildModelRunItem(fixedRun));
    const run = buildRunItem(fixedRun);
    expect(run.displayNameNorm).toBe("barista pro");
    expect(run.schemaVersion).toBe(RANKING_SCHEMA_VERSION);
    expect(run.gsi1pk).toBe(LEADERBOARD_PK);
    expect(run.gsi1sk).toContain(`SCORE#${padScore(fixedRun.score)}#`);
  });

  it("rechaza datos de seed inválidos", () => {
    expect(validateSeedRun(fixedRun)).toBeNull();
    expect(validateSeedRun({ ...fixedRun, score: -1 })).toContain("SEED_SCORE");
    expect(validateSeedRun({ ...fixedRun, score: 1.5 })).toContain("SEED_SCORE");
    expect(validateSeedRun({ ...fixedRun, displayName: "ab" })).toContain("SEED_NAME");
    expect(validateSeedRun({ ...fixedRun, playerId: "p#1" })).toContain("SEED_PLAYER_ID");
    expect(validateSeedRun({ ...fixedRun, cafeReached: 5 })).toContain("SEED_CAFE_REACHED");
    expect(validateSeedRun({ ...fixedRun, levelReached: 0 })).toContain("SEED_LEVEL_REACHED");
    expect(validateSeedRun({ ...fixedRun, durationMs: -1 })).toContain("SEED_DURATION_MS");
    expect(validateSeedRun({ ...fixedRun, createdAt: "no-es-fecha" })).toContain("SEED_CREATED_AT");
  });
});

describe("configuración por entorno", () => {
  it("lee modo local y aws con defaults esperados", () => {
    expect(readConfig({})).toMatchObject({ mode: "aws", profile: "cafe-dash-dev", region: "us-east-1", table: "cafe-dash-ranking", endpoint: "" });
    expect(readConfig({ RANKING_MODE: "LOCAL" })).toMatchObject({ mode: "local", endpoint: "http://localhost:8000" });
    expect(readConfig({ RANKING_MODE: "local", DYNAMODB_ENDPOINT: "http://127.0.0.1:9000" }).endpoint).toBe("http://127.0.0.1:9000");
  });

  it("valida LIMIT y opciones numéricas estrictamente", () => {
    expect(parseLimit(undefined).value).toBe(10);
    expect(parseLimit("7").value).toBe(7);
    expect(parseLimit("0").error).toContain("LIMIT inválido");
    expect(parseLimit("101").error).toContain("LIMIT inválido");
    expect(parseLimit("1e2").error).toContain("LIMIT inválido");
    expect(parseIntegerOption(" 42 ", "X", { defaultValue: 0, min: 0, max: 100 }).value).toBe(42);
  });

  it("valida datos de seed desde env", () => {
    expect(readSeedInput({}).input.score).toBe(1337);
    expect(readSeedInput({ SEED_SCORE: "42", SEED_NAME: "Cafe Tester" }).input.score).toBe(42);
    expect(readSeedInput({ SEED_SCORE: "1e3" }).error).toContain("SEED_SCORE inválido");
    expect(readSeedInput({ SEED_NAME: "ab" }).error).toContain("SEED_NAME inválido");
    expect(readSeedInput({ SEED_RUN_ID: "r#1" }).error).toContain("SEED_RUN_ID inválido");
  });

  it("acepta solo formatos de salida conocidos", () => {
    expect(parseOutput(undefined)).toBe("table");
    expect(parseOutput("JSON")).toBe("json");
    expect(() => parseOutput("csv")).toThrow("OUTPUT inválido");
  });
});

describe("salida y errores seguros", () => {
  it("ordena el top por score desc y expone los campos del contrato", () => {
    const entries = toEntries([
      { playerId: "p1", displayName: "Bajo", score: 10, cafeReached: 1, levelReached: 1, createdAt: "2026-12-21T12:00:00.000Z", runId: "r1" },
      { playerId: "p2", displayName: "Alto", score: 30, cafeReached: 4, levelReached: 5, createdAt: "2026-12-21T12:01:00.000Z", runId: "r2" },
      { playerId: "p3", displayName: "Medio", score: 20, cafeReached: 2, levelReached: 3, createdAt: "2026-12-21T12:02:00.000Z", runId: "r3" },
    ]);
    expect(entries.map((e) => e.displayName)).toEqual(["Alto", "Medio", "Bajo"]);
    expect(entries.map((e) => e.rank)).toEqual([1, 2, 3]);
    expect(Object.keys(entries[0])).toEqual([
      "rank", "playerId", "displayName", "score", "cafeReached", "levelReached", "createdAt", "runId",
    ]);
  });

  it("no filtra credenciales en logs ni mensajes de error", () => {
    expect(safeEndpoint("https://user:secret@localhost:8000/db?token=abc123")).toBe("https://localhost:8000/db");
    expect(redact("AKIAIOSFODNN7EXAMPLE y password=hunter2")).not.toContain("AKIA");
    expect(redact("password=hunter2")).not.toContain("hunter2");
    const config = readConfig({ RANKING_MODE: "local" });
    const message = formatError(
      { name: "UnknownError", message: "password=hunter2 en AKIAIOSFODNN7EXAMPLE" },
      config,
      "seed",
    );
    expect(message).not.toContain("hunter2");
    expect(message).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(message).not.toContain("secret");
    expect(message).toContain("tabla=cafe-dash-ranking modo=local");
  });

  it("da mensajes concretos para tabla faltante y conexión local", () => {
    const config = readConfig({ RANKING_MODE: "local" });
    expect(formatError({ name: "ResourceNotFoundException", message: "table missing" }, config, "lectura"))
      .toContain("create-table.mjs");
    expect(formatError({ name: "TimeoutError", message: "connect ECONNREFUSED 127.0.0.1:8000" }, config, "lectura"))
      .toContain("docker compose");
    expect(formatError({ name: "AccessDeniedException", message: "AccessDenied" }, config, "seed"))
      .toContain("permisos insuficientes");
  });

  it("reconoce errores de red anidados (fetch -> AggregateError) y guardas propias", () => {
    const config = readConfig({ RANKING_MODE: "local" });
    const nested = { name: "AggregateError", message: "", code: "ECONNREFUSED" };
    expect(formatError({ name: "TypeError", message: "fetch failed", cause: nested }, config, "lectura"))
      .toContain("no se pudo conectar");
    const validation = formatError(new Error("LIMIT inválido: usar un entero entre 1 y 100."), config, "lectura");
    expect(validation).toContain("LIMIT inválido");
    expect(validation).not.toContain("..");
  });
});
