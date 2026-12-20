import type { PlayerProfile } from "../../shared/types";

const PROFILE_KEY = "cafe-dash:profile:v1";

export function loadLocalProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerProfile;
    if (!parsed.playerId || !parsed.displayName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}
