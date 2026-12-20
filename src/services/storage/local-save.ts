import type { PlayerProfile } from "../../shared/types";
import { sanitizeDisplayName, validateDisplayName } from "../ranking/ranking-model";

const PROFILE_KEY = "cafe-dash:profile:v1";

function isValidIsoDate(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && !Number.isNaN(Date.parse(value));
}

function isPlayerProfile(value: unknown): value is PlayerProfile {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PlayerProfile>;
  if (typeof candidate.playerId !== "string" || candidate.playerId.trim().length === 0) return false;
  if (typeof candidate.displayName !== "string") return false;
  if (validateDisplayName(candidate.displayName)) return false;
  if (!isValidIsoDate(candidate.createdAt)) return false;
  return true;
}

export function loadLocalProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlayerProfile(parsed)) {
      localStorage.removeItem(PROFILE_KEY);
      return null;
    }
    return {
      ...parsed,
      playerId: parsed.playerId.trim(),
      displayName: sanitizeDisplayName(parsed.displayName),
      createdAt: parsed.createdAt,
    };
  } catch (err) {
    console.warn("Perfil local inválido, se reinicia:", err);
    try {
      localStorage.removeItem(PROFILE_KEY);
    } catch {
      // ignorar errores de storage (modo privado / cuotas)
    }
    return null;
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  const clean: PlayerProfile = {
    playerId: profile.playerId.trim(),
    displayName: sanitizeDisplayName(profile.displayName),
    createdAt: profile.createdAt,
  };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
}
