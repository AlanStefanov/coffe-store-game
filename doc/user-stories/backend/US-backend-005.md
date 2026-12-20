# US-backend-005: Esquema y migración versionada de guardado local/perfil

## Metadatos
- **ID:** US-backend-005
- **Título:** Esquema y migración versionada de guardado local/perfil
- **Tipo:** feature
- **Prioridad:** Media
- **Estimación:** M

## Historia
- **Como** jugador que vuelve al juego en el mismo navegador
- **Quiero** que mi perfil local y progreso básico se carguen aunque cambie la estructura de guardado
- **Para** no perder mi identidad de ranking ni tener errores por datos viejos en `localStorage`

## Contexto
Actualmente `src/services/storage/local-save.ts` guarda y lee el perfil en la clave `cafe-dash:profile:v1` con validación mínima (`playerId`, `displayName`). El tipo `PlayerProfile` está en `src/shared/types.ts`. No existe aún un esquema versionado para estado de juego/progreso ni migraciones entre versiones.

El roadmap (`doc1.md`) contempla progreso de campaña y, a futuro, sincronización con login Google. Esta historia prepara una base local robusta y migrable (sin romper el MVP).

## Criterios de aceptación
- [ ] Se define un esquema versionado para el guardado local (perfil y, si aplica, metadata/progreso mínimo) con `schemaVersion` explícito.
- [ ] La lectura de guardado soporta datos legacy (sin versión o v1 actual) y los migra a la versión vigente sin perder `playerId`, `displayName` ni `createdAt`.
- [ ] Si el dato guardado está corrupto o incompleto, el sistema falla de forma segura (retorna estado por defecto/null controlado) sin romper la app.
- [ ] El guardado migra de forma atómica a nivel de clave (escritura completa de la nueva estructura) y evita loops de migración.
- [ ] Se documenta la política de compatibilidad: versiones soportadas, estrategia de fallback y cómo agregar una migración vN -> vN+1.
- [ ] La implementación mantiene compatibilidad con el flujo actual de nombre/ranking (Hito 1) y no introduce dependencias de backend remoto.
- [ ] Se incluyen pruebas unitarias para casos: válido actual, legacy v1, JSON inválido, campos faltantes y migración exitosa.

## Tareas técnicas
- [ ] Diseñar estructura de `LocalSave` (ej. perfil + settings/progreso placeholder) y constantes de clave/versión en `src/services/storage/`.
- [ ] Implementar utilidades `load/save/migrate` en `local-save.ts` (o módulo equivalente) con validación defensiva.
- [ ] Definir migraciones puras y testeables (por ejemplo `migrateV1ToV2`) y un punto único de entrada `migrateToLatest`.
- [ ] Actualizar usos de perfil en frontend/servicios solo si es necesario para consumir la nueva API de guardado (mantener alcance mínimo).
- [ ] Agregar tests en `tests/` (Vitest) cubriendo migraciones y fallos seguros.
- [ ] Documentar el esquema y la convención de versionado en `README.md` o comentario técnico cercano al módulo.

## Sugerencia de rama
- `feature/US-backend-005-local-save-schema-migrations`

## Dependencias / Notas
- Relacionada con `src/services/storage/local-save.ts` y `src/shared/types.ts`.
- Complementa US-backend-004 porque el perfil local alimenta el payload de ranking.
- Preparar el esquema pensando en futura sync con Google (v2), pero sin implementar auth en esta historia.