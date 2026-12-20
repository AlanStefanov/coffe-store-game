import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN, DISPLAY_NAME_PATTERN } from "../../shared/constants";
import type { RunResult } from "../../shared/types";

export const RANKING_SCHEMA_VERSION = 1;
export const LEADERBOARD_PK = "LB#v1";
export const MAX_SCORE = 9_999_999_999;
export const MAX_DURATION_MS = 1000 * 60 * 60;

export function sanitizeDisplayName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function validateDisplayName(name: string): string | null {
  const clean = sanitizeDisplayName(name);
  if (clean.length < DISPLAY_NAME_MIN || clean.length > DISPLAY_NAME_MAX) {
    return `El nombre debe tener entre ${DISPLAY_NAME_MIN} y ${DISPLAY_NAME_MAX} caracteres.`;
  }
  if (!DISPLAY_NAME_PATTERN.test(clean)) {
    return "Usá letras, números, espacios, punto, guion o guion bajo.";
  }
  return null;
}

export function normalizeDisplayName(name: string): string {
  return sanitizeDisplayName(name).toLowerCase();
}

export function padScore(score: number): string {
  const safe = Math.max(0, Math.min(MAX_SCORE, Math.floor(score)));
  return String(MAX_SCORE - safe).padStart(10, "0");
}

export function validateRunResult(run: RunResult): string | null {
  if (!run.playerId) return "Falta playerId.";
  if (!run.runId) return "Falta runId.";
  if (!run.displayName) return "Falta displayName.";
  if (!Number.isInteger(run.score) || run.score < 0 || run.score > MAX_SCORE) return "Score inválido.";
  if (!Number.isInteger(run.cafeReached) || run.cafeReached < 1 || run.cafeReached > 4) return "Café inválido.";
  if (!Number.isInteger(run.levelReached) || run.levelReached < 1 || run.levelReached > 5) return "Nivel inválido.";
  if (!Number.isInteger(run.durationMs) || run.durationMs < 0 || run.durationMs > MAX_DURATION_MS) return "Duración inválida.";
  if (!run.createdAt || Number.isNaN(Date.parse(run.createdAt))) return "Fecha inválida.";
  const nameErr = validateDisplayName(run.displayName);
  if (nameErr) return nameErr;
  return null;
}

export function buildProfileItem(profile: { playerId: string; displayName: string; createdAt: string }) {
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
    bestScore: 0,
    schemaVersion: RANKING_SCHEMA_VERSION,
  };
}

export function buildRunItem(run: RunResult) {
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
