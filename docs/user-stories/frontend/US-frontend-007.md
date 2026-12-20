# US-frontend-007: Datos declarativos de campaña 4x5 y selector de niveles

- **ID:** US-frontend-007
- **Título:** US-frontend-(007) Datos declarativos de campaña 4x5 y selector de niveles
- **Tipo:** feature
- **Prioridad:** Media
- **Estimación:** M

## Como
jugador

## Quiero
ver la campaña de 4 cafeterías x 5 niveles y elegir qué nivel jugar

## Para
entender mi progresión, rejugar niveles y sentir que el café aesthetic evoluciona con cada mejora absurda

## Contexto
La campaña está definida de forma declarativa en `src/campaign/`. Hoy solo existe `src/campaign/cafes/cafe-01.ts` con 5 niveles y `src/campaign/progression.ts` exporta `[cafe01]` (Hito 1). Los tipos están en `src/campaign/types.ts` (`CafeConfig`, `LevelConfig`).

La UI actual no tiene selector: `src/scenes/menu-scene.ts` muestra un botón "Jugar turno de prueba" y `src/app/game.ts` ejecuta `playTestRun()` fijo a Café 1 Nivel 1. Esta historia prepara/implementa la estructura de campaña 4x5 y un selector de niveles en UI, manteniendo datos declarativos (sin hardcodear escenas por nivel).

## Criterios de aceptación
- [ ] Existen definiciones declarativas para la campaña 4x5 (4 cafeterías, 5 niveles cada una) en `src/campaign/` con IDs, metas, clientes y flags de desbloqueos (PCs/consolas) por nivel.
- [ ] La campaña mantiene la misma planta física por cafetería y modela mejoras acumulativas por nivel (datos, no lógica duplicada).
- [ ] El menú (`src/scenes/menu-scene.ts`) muestra un selector de café/nivel con nombre temático y broma breve en español.
- [ ] El usuario puede seleccionar un nivel disponible y comenzar la partida desde esa selección.
- [ ] Los niveles bloqueados/no disponibles se muestran deshabilitados con mensaje claro (ej. "Conseguí más propinas para desbloquear este caos").
- [ ] `src/app/game.ts` recibe la selección y usa la configuración del nivel elegido (no valores fijos).
- [ ] La UI maneja el caso de campaña incompleta sin romperse (fallback al Café 1 Nivel 1).

## Tareas técnicas
- [ ] Completar/estructurar archivos de datos en `src/campaign/cafes/` (`cafe-01.ts` a `cafe-04.ts`) siguiendo `CafeConfig`.
- [ ] Extender `src/campaign/progression.ts` para exponer la campaña completa y helpers (`getCafe`, `getLevel`, `getNextLevel`).
- [ ] Evaluar si `src/campaign/types.ts` necesita campos para desbloqueo/progresión (ej. `unlocked`, `unlockCost`, `upgrades`).
- [ ] Actualizar `src/scenes/menu-scene.ts` para renderizar selector de cafetería/nivel y estado bloqueado/disponible.
- [ ] Actualizar `src/app/game.ts` para iniciar partida con `LevelConfig` seleccionado.
- [ ] Mostrar contexto del nivel en `src/scenes/level-scene.ts` o HUD (café, nivel, chiste/meta).
- [ ] Agregar validación simple para detectar IDs duplicados o niveles faltantes en la campaña (test o chequeo en carga).

## Rama sugerida
`feature/US-frontend-007-campana-4x5-selector-niveles`

## Dependencias / notas
- Depende de US-frontend-001 (navegación) y se integra mejor con US-frontend-004 (core loop real).
- Roadmap Hito 4 (`doc1.md`): campaña 4x5, mejoras acumulativas, desbloqueo de PCs/consolas, datos declarativos.
- No implementar persistencia remota de progreso en esta historia; solo selección/UI y datos locales.
- Mantener tono satírico en nombres/chistes (avocado toast, coworking pretencioso, consola "irónica").
