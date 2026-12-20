# US-backend-004: Contrato API-ready del servicio de ranking con validación e idempotencia

## Metadatos
- **ID:** US-backend-004
- **Título:** Contrato API-ready del servicio de ranking con validación e idempotencia
- **Tipo:** feature
- **Prioridad:** Alta
- **Estimación:** L

## Historia
- **Como** desarrollador del juego
- **Quiero** un contrato de servicio de ranking independiente del transporte (DynamoDB directo / API futura)
- **Para** poder enviar y consultar puntajes de forma segura hoy y migrar a backend con auth Google sin reescribir el juego

## Contexto
El Hito 1 ya define la interfaz `RankingClient` y una implementación en memoria en `src/services/ranking/ranking-client.ts`, además de validaciones/utilidades en `src/services/ranking/ranking-model.ts` (sanitización de nombre, `validateRunResult`, construcción de items DynamoDB). Los tipos compartidos viven en `src/shared/types.ts` (`PlayerProfile`, `RunResult`).

Actualmente el ranking se orienta a uso MVP; para v2 (ver `doc1.md`) se planea auth con Google y sincronización entre dispositivos. Esta historia define un contrato Node-safe / API-ready para que la futura API pueda validar payloads y garantizar idempotencia sin depender de credenciales AWS en el navegador.

## Criterios de aceptación
- [ ] Se define un contrato de entrada/salida para operaciones de ranking (upsert profile, submit run, get top scores) con tipos claros y serializables (JSON), reutilizando o alineando `src/shared/types.ts`.
- [ ] `submitRun` define semántica idempotente por `runId` (reintentos no duplican la run ni alteran el ranking de forma inconsistente).
- [ ] Se especifica y aplica validación de payload para perfil y run (nombre, score, cafe/level, duración, fechas ISO, schemaVersion) usando/regresando a `ranking-model.ts` como fuente de verdad.
- [ ] El contrato contempla errores de validación y conflictos de idempotencia con códigos/mensajes mapeables a una futura API HTTP (ej. 400/409) sin acoplarse a DynamoDB.
- [ ] Se documenta la separación de responsabilidades: cliente de juego (interfaz) vs adaptador de persistencia (DynamoDB/API), manteniendo compatibilidad con `MemoryRankingClient`.
- [ ] El diseño deja previsto que la identidad final vendrá de auth (Google en v2) y que `playerId` no debe ser confiable solo por input del cliente en producción.
- [ ] No se introducen secretos ni dependencia de credenciales AWS en el runtime del navegador para el contrato definitivo.

## Tareas técnicas
- [ ] Revisar `src/services/ranking/ranking-client.ts` y `src/services/ranking/ranking-model.ts` para extraer el contrato mínimo estable (request/response/error).
- [ ] Definir tipos DTO/resultado de validación (por ejemplo `ValidationResult`/errores tipados) y documentarlos en el código o doc técnica asociada.
- [ ] Especificar regla de idempotencia: misma `runId` + mismo `playerId` => operación segura (no-op o respuesta estable); conflicto de payload => error explícito.
- [ ] Alinear `buildProfileItem`/`buildRunItem` y `validateRunResult` con el contrato (campos obligatorios, normalización de `displayName`).
- [ ] Definir punto de extensión para un futuro `HttpRankingClient`/API (sin implementarlo en esta US) y mantener `MemoryRankingClient` como referencia de comportamiento.
- [ ] Agregar notas de migración v2 en `README.md` o documento técnico (auth Google, backend como autoridad de identidad/score).

## Sugerencia de rama
- `feature/US-backend-004-ranking-service-contract`

## Dependencias / Notas
- Depende de US-backend-002/003 para validar el contrato contra el esquema real de DynamoDB.
- Relacionada con `doc1.md` (fase 2: Google auth/sync) y `.env.example` (modos de ranking).
- No implementa UI ni login Google; solo contrato y reglas de backend/servicio.