import type { CafeConfig } from "../types";

export const cafe01: CafeConfig = {
  id: 1,
  name: "La Tostada Existencial",
  theme: "minimalismo beige y ansiedad artesanal",
  levels: [
    { cafeId: 1, level: 1, goalScore: 500, customers: 6, timeLimitSec: 180, tables: 4, initialSpawnDelaySec: 2, spawnIntervalSec: 12, tableCapacities: [2, 2, 4, 2], groupSizes: [1, 2, 1, 2, 4, 1], menuReadSec: 3, brewTimeSec: 5, consumeTimeSec: 6, basePrice: 100, hasPcStations: false, hasConsoles: false, joke: "El avocado toast viene con crisis de identidad." },
    { cafeId: 1, level: 2, goalScore: 800, customers: 8, timeLimitSec: 100, tables: 4, hasPcStations: false, hasConsoles: false, joke: "Ahora con leche de avena que también tiene agenda." },
    { cafeId: 1, level: 3, goalScore: 1200, customers: 10, timeLimitSec: 110, tables: 5, hasPcStations: true, hasConsoles: false, joke: "Llegaron las PCs para freelancers que 'casi terminan el guion'." },
    { cafeId: 1, level: 4, goalScore: 1600, customers: 12, timeLimitSec: 120, tables: 5, hasPcStations: true, hasConsoles: false, joke: "Se desbloquea el rincón coworking: mismo café, triple ego." },
    { cafeId: 1, level: 5, goalScore: 2100, customers: 14, timeLimitSec: 130, tables: 5, hasPcStations: true, hasConsoles: true, joke: "La consola retro aparece 'irónicamente'." },
  ],
};
