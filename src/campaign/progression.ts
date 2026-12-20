import { cafe01 } from "./cafes/cafe-01";
import type { CafeConfig } from "./types";

// Hito 1: solo base de campaña declarativa (café 1). El resto se completa en Hito 4.
export const campaign: CafeConfig[] = [cafe01];

export function getCafe(cafeId: number): CafeConfig | undefined {
  return campaign.find((c) => c.id === cafeId);
}
