# US-frontend-003: HUD y pantalla de resultados con feedback claro

- **ID:** US-frontend-003
- **Título:** US-frontend-(003) HUD y pantalla de resultados con feedback claro en español
- **Tipo:** improvement
- **Prioridad:** Alta
- **Estimación:** S

## Como
jugador en medio del turno

## Quiero
ver un HUD legible y una pantalla de resultados con feedback claro

## Para
entender cuántos puntos llevo, cuánto tiempo queda y qué pasó al terminar la partida

## Contexto
En el Hito 1 el HUD se renderiza en `src/scenes/level-scene.ts` (`renderHud`) y la pantalla final en `src/scenes/results-scene.ts` (`renderResults`). El orquestador `src/app/game.ts` arma un `RunResult` simulado y controla el mensaje de envío al ranking. Los estilos están en `src/ui/styles.css` (`.hud`, `.pill`, `.panel`) y los tipos en `src/shared/types.ts`.

Esta historia mejora la claridad visual y textual (en español, con tono de café aesthetic) sin introducir aún la lógica completa del gameplay del Hito 2.

## Criterios de aceptación
- [ ] El HUD muestra nombre del barista, puntaje, pedidos servidos/objetivo y tiempo restante con etiquetas en español.
- [ ] Los valores del HUD se actualizan sin parpadeos molestos y son legibles sobre el fondo del juego.
- [ ] La pantalla de resultados muestra puntaje final, café/nivel alcanzado, duración y nombre del jugador.
- [ ] La pantalla de resultados muestra estados de envío al ranking: "enviando", "guardado" y "error/no enviado" con texto entendible.
- [ ] El botón "Volver al menú" funciona y no deja estados visuales inconsistentes.
- [ ] El copy mantiene el tono satírico (ej. "rush estético") pero prioriza claridad de información.
- [ ] El layout funciona en desktop y móvil (sin solaparse con el HUD).

## Tareas técnicas
- [ ] Ajustar la estructura de `renderHud` en `src/scenes/level-scene.ts` (semántica HTML, labels y formato de números/tiempo).
- [ ] Ajustar `renderResults` en `src/scenes/results-scene.ts` para estados de envío y resumen de partida.
- [ ] Refinar estilos de `.hud`, `.pill` y `.panel` en `src/ui/styles.css` (contraste, espaciado, responsive).
- [ ] Revisar en `src/app/game.ts` cómo se compone `RunResult` y los mensajes de `submitStatus`.
- [ ] Confirmar campos usados de `RunResult` en `src/shared/types.ts`.
- [ ] Evitar duplicación de utilidades de escape HTML (considerar helper compartido en `src/shared/utils.ts`).

## Rama sugerida
`feature/US-frontend-003-hud-resultados-feedback`

## Dependencias / notas
- Depende de US-frontend-001.
- Se complementa con US-frontend-004 (datos reales de gameplay) y US-frontend-005 (estado real de ranking).
- No modificar el contrato de DynamoDB; solo representar estados que entrega el cliente de ranking.
