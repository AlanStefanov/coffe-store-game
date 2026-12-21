/**
 * Espejo deliberado de `src/services/ranking/ranking-model.ts` y `src/shared/constants.ts`.
 * Los scripts de tools son `.mjs` y no pueden importar TypeScript directamente, por eso
 * `tests/unit/ranking-tools.test.mjs` verifica que ambos contratos sigan iguales.
 * Si cambiás el modelo, actualizá este archivo en el mismo cambio.
 */

export const RANKING_SCHEMA_VERSION = 1;
export const LEADERBOARD_PK = "LB#v1";
export const MAX_SCORE = 9_999_999_999;
export const MAX_DURATION_MS = 1000 * 60 * 60;

export const DISPLAY_NAME_MIN = 3;
export const DISPLAY_NAME_MAX = 16;
export const DISPLAY_NAME_PATTERN = /^[a-zA-Z0-9 _.\-áéíóúÁÉÍÓÚñÑ]+$/;

export function sanitizeDisplayName(name) {
  return name.trim().replace(/\s+/g, " ");
}

export function normalizeDisplayName(name) {
  return sanitizeDisplayName(name).toLowerCase();
}

export function padScore(score) {
  const safe = Math.max(0, Math.min(MAX_SCORE, Math.floor(score)));
  return String(MAX_SCORE - safe).padStart(10, "0");
}

export function validateDisplayName(name) {
  const clean = sanitizeDisplayName(name);
  if (clean.length < DISPLAY_NAME_MIN || clean.length > DISPLAY_NAME_MAX) {
    return `El nombre debe tener entre ${DISPLAY_NAME_MIN} y ${DISPLAY_NAME_MAX} caracteres.`;
  }
  if (!DISPLAY_NAME_PATTERN.test(clean)) {
    return "Usá letras, números, espacios, punto, guion o guion bajo.";
  }
  return null;
}

/** Los ids forman parte de las claves (`PLAYER#id`, `RUN#...#id`): `#` y espacios son ambiguos. */
export function validateSeedId(value, label) {
  const text = String(value ?? "");
  if (!text.trim()) return `${label} inválido: no puede estar vacío.`;
  if (text.length > 64) return `${label} inválido: máximo 64 caracteres.`;
  if (!/^[A-Za-z0-9._-]+$/.test(text)) {
    return `${label} inválido: usar letras, números, punto, guion o guion bajo (sin # ni espacios).`;
  }
  return null;
}

/** Equivalente a `validateRunResult` del modelo, para no escribir items corruptos en el seed. */
export function validateSeedRun(run) {
  const playerErr = validateSeedId(run.playerId, "SEED_PLAYER_ID");
  if (playerErr) return playerErr;
  const runErr = validateSeedId(run.runId, "SEED_RUN_ID");
  if (runErr) return runErr;
  const nameErr = validateDisplayName(run.displayName);
  if (nameErr) return `SEED_NAME inválido: ${nameErr}`;
  if (!Number.isInteger(run.score) || run.score < 0 || run.score > MAX_SCORE) {
    return `SEED_SCORE inválido: usar un entero entre 0 y ${MAX_SCORE}.`;
  }
  if (!Number.isInteger(run.cafeReached) || run.cafeReached < 1 || run.cafeReached > 4) {
    return "SEED_CAFE_REACHED inválido: usar un entero entre 1 y 4.";
  }
  if (!Number.isInteger(run.levelReached) || run.levelReached < 1 || run.levelReached > 5) {
    return "SEED_LEVEL_REACHED inválido: usar un entero entre 1 y 5.";
  }
  if (!Number.isInteger(run.durationMs) || run.durationMs < 0 || run.durationMs > MAX_DURATION_MS) {
    return "SEED_DURATION_MS inválido: usar un entero entre 0 y 3600000.";
  }
  if (!run.createdAt || Number.isNaN(Date.parse(run.createdAt))) {
    return "SEED_CREATED_AT inválido: usar una fecha ISO 8601 (ej. 2026-12-21T12:00:00.000Z).";
  }
  return null;
}

export function buildProfileItem(profile) {
  const displayName = sanitizeDisplayName(profile.displayName);
  return {
    pk: `PLAYER#${profile.playerId}`,
    sk: "PROFILE",
    entityType: "PROFILE",
    playerId: profile.playerId,
    displayName,
    displayNameNorm: normalizeDisplayName(displayName),
    createdAt: profile.createdAt,
    updatedAt: profile.createdAt,
    bestScore: profile.bestScore ?? 0,
    schemaVersion: RANKING_SCHEMA_VERSION,
  };
}

export function buildRunItem(run) {
  const displayName = sanitizeDisplayName(run.displayName);
  const invScore = padScore(run.score);
  return {
    pk: `PLAYER#${run.playerId}`,
    sk: `RUN#${run.createdAt}#${run.runId}`,
    entityType: "RUN",
    playerId: run.playerId,
    runId: run.runId,
    displayName,
    displayNameNorm: normalizeDisplayName(displayName),
    score: Math.floor(run.score),
    invScore,
    cafeReached: run.cafeReached,
    levelReached: run.levelReached,
    durationMs: run.durationMs,
    createdAt: run.createdAt,
    schemaVersion: RANKING_SCHEMA_VERSION,
    gsi1pk: LEADERBOARD_PK,
    gsi1sk: `SCORE#${invScore}#${run.createdAt}#${run.runId}`,
  };
}
