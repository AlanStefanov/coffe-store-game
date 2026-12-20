# US-frontend-002: Ingreso de nombre con validación y persistencia local

- **ID:** US-frontend-002
- **Título:** US-frontend-(002) Ingreso de nombre con validación y persistencia local
- **Tipo:** feature
- **Prioridad:** Alta
- **Estimación:** S

## Como
jugador nuevo o recurrente

## Quiero
ingresar mi alias de barista con validación y que quede guardado en mi navegador

## Para
aparecer en el ranking y no tener que volver a escribir mi nombre cada vez que juego

## Contexto
La pantalla de nombre ya existe en `src/scenes/name-entry-scene.ts` y usa helpers de `src/services/ranking/ranking-model.ts` (`sanitizeDisplayName`, `validateDisplayName`). La persistencia local se maneja en `src/services/storage/local-save.ts` (`cafe-dash:profile:v1`), y el orquestador está en `src/app/game.ts`.

La historia debe reforzar la UX de validación en español, la persistencia local y el comportamiento ante perfiles existentes, manteniendo compatibilidad con el contrato de ranking (displayName/playerId).

## Criterios de aceptación
- [ ] El campo de nombre muestra el valor actual si ya existe un perfil local.
- [ ] Se sanitiza el nombre (trim/espacios) antes de validar y guardar.
- [ ] Nombres inválidos muestran un mensaje claro en español (longitud/caracteres permitidos) sin avanzar de escena.
- [ ] Nombres válidos se guardan en `localStorage` con la clave actual y se refleja en `gameState.profile`.
- [ ] Si el perfil ya existe, se conserva `playerId`/`createdAt` y solo se actualiza el alias cuando corresponda.
- [ ] El botón de guardar se deshabilita durante el submit para evitar dobles envíos.
- [ ] Si falla el registro remoto de perfil, el usuario igual puede continuar (fallback local) y se muestra/loguea el error de forma entendible.

## Tareas técnicas
- [ ] Revisar `renderNameEntry` en `src/scenes/name-entry-scene.ts` para estados de error, loading y accesibilidad del input/botón.
- [ ] Confirmar reglas de validación en `src/services/ranking/ranking-model.ts` y constantes en `src/shared/constants.ts`.
- [ ] Ajustar carga/guardado en `src/services/storage/local-save.ts` (manejo de JSON inválido y versión de clave).
- [ ] Actualizar flujo en `src/app/game.ts` (`showNameEntry`) para conservar IDs y manejar fallos de `upsertProfile`.
- [ ] Asegurar tipado de `PlayerProfile` en `src/shared/types.ts`.
- [ ] Agregar textos de ayuda en español (ejemplos de alias, reglas) coherentes con el tono satírico.

## Rama sugerida
`feature/US-frontend-002-nombre-validacion-persistencia`

## Dependencias / notas
- Depende de US-frontend-001 (navegación base).
- Relacionada con US-frontend-005 (ranking UI) porque el alias se muestra en menú/HUD/resultados.
- No cambiar el contrato de datos de ranking en `tools/dynamodb/*`; usar `ranking-model` como referencia de validación.
