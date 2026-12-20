# US-frontend-004: Core loop jugable Café 1 Nivel 1

- **ID:** US-frontend-004
- **Título:** US-frontend-(004) Core loop jugable Café 1 Nivel 1
- **Tipo:** feature
- **Prioridad:** Alta
- **Estimación:** L

## Como
jugador

## Quiero
jugar un nivel real del Café 1 con clientes, pedidos, paciencia, combos y objetivo de puntaje

## Para
vivir el caos satírico de una cafetería aesthetic estilo Diner Dash en vez de una simulación automática

## Contexto
El Hito 1 solo simula un turno en `src/app/game.ts` (`playTestRun`) y muestra un HUD placeholder en `src/scenes/level-scene.ts`. El Hito 2 requiere un loop jugable para **Café 1 Nivel 1** (config base en `src/campaign/cafes/cafe-01.ts` y tipos en `src/campaign/types.ts`).

La lógica del juego debe quedar separada del render/UI:
- Lógica/dominio (estado de nivel, cola, mesas, pedidos, paciencia, combos, timer, win/fail) en módulos TS puros (ej. `src/gameplay/`), testeable sin DOM/canvas.
- La escena/UI (`src/scenes/level-scene.ts`) y/o capa de render (`src/render/renderer.ts`) solo muestran estado y despachan acciones del jugador.
- El orquestador `src/app/game.ts` inicia/termina la partida y conecta el resultado con `RunResult` (`src/shared/types.ts`).

Contenido temático del nivel: pedidos de café + avocado toast, clientes impacientes, comentarios de "vibras" y presión de turno.

## Criterios de aceptación
- [ ] Al iniciar "Jugar" desde el menú se carga la configuración de Café 1 Nivel 1 (objetivo, clientes, tiempos) desde datos de campaña.
- [ ] El nivel muestra una cola de clientes y mesas/estaciones disponibles; el jugador puede asignar clientes y atender pedidos.
- [ ] Cada cliente tiene pedido y barra/indicador de paciencia que disminuye con el tiempo; al agotarse afecta el resultado (penalización o pérdida).
- [ ] Servir pedidos correctamente suma puntos; encadenar acciones correctas genera combo/multiplicador visible en UI.
- [ ] El nivel tiene temporizador/condición de fin y determina estado `ganado` o `perdido` según objetivo de puntaje/servicio.
- [ ] Al finalizar, se genera un `RunResult` real (score, café/nivel, duración) y se navega a resultados.
- [ ] La lógica de reglas (puntuación, paciencia, combos, win/fail) está en módulos separados del render/DOM y tiene pruebas unitarias básicas.
- [ ] No hay bloqueo de UI; los controles responden con feedback en español ("pedido listo", "cliente se fue indignado", etc.).

## Tareas técnicas
- [ ] Crear módulos de dominio en `src/gameplay/` (ej. `level-state.ts`, `rules.ts`, `actions.ts`) con funciones puras y tipos explícitos.
- [ ] Definir modelo de entidades (cliente, pedido, mesa/estación, estado de nivel) en `src/gameplay/types.ts` o `src/shared/types.ts` según corresponda.
- [ ] Implementar máquina de estados simple de cliente/pedido (esperando, sentado, pidiendo, servido, enojado/ido).
- [ ] Adaptar `src/scenes/level-scene.ts` para renderizar HUD + tablero/controles del nivel y emitir acciones del jugador.
- [ ] Integrar el loop en `src/app/game.ts` (inicio, tick/update, fin de nivel) reemplazando `playTestRun` simulado.
- [ ] Usar `src/campaign/cafes/cafe-01.ts` como fuente de configuración del nivel 1.
- [ ] Agregar tests de lógica (Vitest) en `tests/unit/` para scoring, paciencia y condición de victoria/derrota.
- [ ] Mantener el copy/UI en español con tono satírico del café aesthetic.

## Rama sugerida
`feature/US-frontend-004-core-loop-cafe-1-nivel-1`

## Dependencias / notas
- Depende de US-frontend-001 y US-frontend-003.
- Hito 2 del roadmap (`doc1.md`): "Core Loop jugable" con placeholders visuales.
- No tocar backend DynamoDB; el resultado final se entrega al flujo de ranking existente.
- Coordinar con US-frontend-006 para que el render HD no acople reglas de juego.
