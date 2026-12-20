# US-frontend-008: Accesibilidad y pulido UX

- **ID:** US-frontend-008
- **Título:** US-frontend-(008) Accesibilidad/UX polish (teclado, español, responsive)
- **Tipo:** improvement
- **Prioridad:** Media
- **Estimación:** M

## Como
jugador en desktop o móvil

## Quiero
una interfaz accesible, clara y responsive en español

## Para
jugar sin frustración y entender rápido qué hacer, incluso usando teclado o pantalla chica

## Contexto
La UI actual usa paneles simples en `src/ui/styles.css` y escenas renderizadas por string templates en `src/scenes/*`. El flujo ya cubre intro, nombre, menú, nivel y resultados (`src/app/game.ts`), pero falta un pulido de accesibilidad/UX: foco, navegación por teclado, semántica, feedback de errores y adaptación responsive.

Esta historia no cambia la mecánica principal del juego; mejora la calidad de uso y consistencia del tono en español.

## Criterios de aceptación
- [ ] Todos los botones e inputs son accesibles por teclado (Tab/Shift+Tab/Enter/Espacio) con foco visible.
- [ ] Al cambiar de escena, el foco se coloca en el título o control principal de la pantalla.
- [ ] Los mensajes de error/estado (nombre inválido, ranking no disponible, envío fallido) se anuncian de forma comprensible y están asociados al control cuando corresponda.
- [ ] Los textos visibles y labels están en español, con tono satírico leve pero legible.
- [ ] El layout funciona en viewport móvil y desktop (sin overflow horizontal, botones alcanzables, HUD legible).
- [ ] Controles interactivos tienen tamaño/tap target razonable y contraste suficiente sobre el fondo.
- [ ] No se introducen regresiones en el flujo principal (intro -> nombre -> menú -> partida -> resultados).

## Tareas técnicas
- [ ] Revisar semántica HTML en `src/scenes/intro-scene.ts`, `name-entry-scene.ts`, `menu-scene.ts`, `level-scene.ts`, `results-scene.ts` (headings, labels, roles/aria cuando haga falta).
- [ ] Agregar manejo de foco en transiciones de escena (en escenas o utilitario común llamado desde `src/app/game.ts`).
- [ ] Mejorar estilos de foco/estados (`:focus-visible`, disabled, error) en `src/ui/styles.css`.
- [ ] Ajustar responsive del HUD/paneles en `src/ui/styles.css` (breakpoints simples, wrapping, tamaños de fuente).
- [ ] Estandarizar copy en español y evitar mezcla innecesaria de idiomas en UI.
- [ ] Revisar que `index.html` tenga idioma `es` y metadatos/estructura mínima coherente para accesibilidad.
- [ ] Agregar checklist manual de QA de teclado/responsive en la descripción de PR o documentación de la historia.

## Rama sugerida
`feature/US-frontend-008-accesibilidad-ux-polish`

## Dependencias / notas
- Depende de US-frontend-001 a US-frontend-003; recomendable aplicar después de estabilizar US-frontend-004/005.
- No toca contratos backend; solo presentación y comportamiento de UI.
- Mantener consistencia con el tono de `doc1.md` (satírico café aesthetic) sin sacrificar claridad.
