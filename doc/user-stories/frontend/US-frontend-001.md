# US-frontend-001: Shell/UI base y navegación de escenas

- **ID:** US-frontend-001
- **Título:** US-frontend-(001) Shell/UI base y navegación de escenas
- **Tipo:** feature
- **Prioridad:** Alta
- **Estimación:** M

## Como
jugador de *Aesthetic Brew & Console Dash*

## Quiero
un flujo claro entre intro, ingreso de nombre, menú, partida y resultados

## Para
entender el ciclo completo del turno sin fricción y con el tono satírico del café aesthetic

## Contexto
El Hito 1 ya tiene un esqueleto funcional con escenas y estado en memoria. Esta historia consolida el "shell" de UI y navegación:
- `src/main.ts` monta la app en `#ui-root`.
- `src/app/game.ts` orquesta transiciones (`showIntro`, `showNameEntry`, `showMenu`, `playTestRun`, `showResults`).
- `src/app/state.ts` mantiene `scene/profile/lastResult`.
- Escenas: `src/scenes/intro-scene.ts`, `name-entry-scene.ts`, `menu-scene.ts`, `level-scene.ts`, `results-scene.ts`.
- Estilos base en `src/ui/styles.css`.

No se modifica lógica de backend/ranking salvo consumo del cliente existente.

## Criterios de aceptación
- [ ] Al iniciar la app se muestra la intro (`Empezar turno`) y no hay errores de consola.
- [ ] Desde intro se puede avanzar a ingreso de nombre (o a menú si ya hay perfil cargado, según regla definida).
- [ ] Desde menú se puede iniciar un turno y al finalizar se ve la pantalla de resultados.
- [ ] Desde resultados se puede volver al menú y repetir el flujo sin recargar la página.
- [ ] El estado actual (`scene`, `profile`, `lastResult`) se actualiza de forma consistente durante la navegación.
- [ ] Los textos visibles están en español y mantienen el tono humorístico del juego.
- [ ] La UI usa el contenedor `#ui-root` y estilos existentes sin romper el layout base.

## Tareas técnicas
- [ ] Revisar y ajustar la máquina de navegación en `src/app/game.ts` (transiciones y guardas por perfil).
- [ ] Asegurar que cada escena en `src/scenes/*` reciba callbacks claros y no duplique listeners.
- [ ] Centralizar/confirmar el contrato de estado en `src/app/state.ts` y tipos en `src/shared/types.ts`.
- [ ] Pulir estructura HTML/CSS común de paneles y HUD en `src/ui/styles.css`.
- [ ] Verificar montaje en `src/main.ts` e `index.html` (`#ui-root` / `#game-root`).
- [ ] Agregar manejo básico de errores de navegación (fallback a intro/menú) con mensajes en español.

## Rama sugerida
`feature/US-frontend-001-shell-navegacion-escenas`

## Dependencias / notas
- Base para todas las demás historias frontend.
- Depende del esqueleto actual del Hito 1 (ya presente).
- No tocar scripts de `tools/dynamodb/*` ni contratos de DynamoDB; solo referenciar el flujo de ranking existente.
