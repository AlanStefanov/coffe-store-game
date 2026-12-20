# US-frontend-005: Integración de ranking en UI

- **ID:** US-frontend-005
- **Título:** US-frontend-(005) Integración de ranking en UI (top, envío y errores)
- **Tipo:** feature
- **Prioridad:** Alta
- **Estimación:** M

## Como
jugador competitivo (pero aesthetic)

## Quiero
ver el top de puntajes y saber si mi resultado se guardó correctamente

## Para
comparar mi desempeño y confiar en que el ranking funciona incluso si falla la conexión

## Contexto
La UI ya consume un `RankingClient` a través de `src/app/game.ts` y `src/services/ranking/index.ts`. Actualmente el cliente activo es `MemoryRankingClient` (`src/services/ranking/ranking-client.ts`) y el contrato de datos/validación está en `src/services/ranking/ranking-model.ts` y `tools/dynamodb/ranking-contract.mjs`. El menú (`src/scenes/menu-scene.ts`) muestra top y estado; resultados (`src/scenes/results-scene.ts`) muestra estado de envío.

Esta historia completa la integración de UI del ranking con estados claros, manejo offline/error y preparación para cambiar de implementación (memoria/local/AWS) sin tocar la UI.

## Criterios de aceptación
- [ ] El menú carga y muestra el top de ranking (nombre, puntaje, café/nivel) ordenado correctamente.
- [ ] El menú muestra estados de carga, vacío, éxito y error en español.
- [ ] Si falla la lectura remota, la UI permite seguir jugando y muestra un mensaje no bloqueante.
- [ ] Al terminar una partida, la pantalla de resultados indica si el puntaje se está enviando, se guardó o no se pudo guardar.
- [ ] El flujo de envío no bloquea la navegación de regreso al menú.
- [ ] La UI no expone secretos ni detalles internos de AWS; solo mensajes amigables y estado de modo (`appConfig.rankingMode`).
- [ ] El manejo de errores cubre `upsertProfile`, `getTopScores` y `submitRun`.

## Tareas técnicas
- [ ] Revisar `createRankingClient` en `src/services/ranking/index.ts` para punto único de selección de implementación.
- [ ] Ajustar estados y render en `src/app/game.ts` (carga de top, submit, mensajes).
- [ ] Mejorar `renderMenu` en `src/scenes/menu-scene.ts` para estados loading/empty/error y formato consistente.
- [ ] Mejorar `renderResults` en `src/scenes/results-scene.ts` para feedback de envío y reintento visual (si aplica).
- [ ] Reusar tipos `LeaderboardEntry`/`RankingClient` desde `src/services/ranking/ranking-client.ts`.
- [ ] Alinear campos mostrados con `RunResult` (`src/shared/types.ts`) y configuración (`src/app/config.ts`).
- [ ] Definir estrategia UI de fallback/offline (ej. mantener resultado visible localmente aunque falle envío).

## Rama sugerida
`feature/US-frontend-005-ranking-ui-estados`

## Dependencias / notas
- Depende de US-frontend-001, US-frontend-002 y US-frontend-003.
- Contrato de backend a respetar (solo referencia): `tools/dynamodb/ranking-contract.mjs`, `tools/dynamodb/put-score.mjs`, `tools/dynamodb/get-top-scores.mjs`.
- No implementar credenciales AWS en frontend; la UI consume la abstracción `RankingClient`.
- Considerar futuro login Google (v2) sin romper el modelo de perfil local actual.
