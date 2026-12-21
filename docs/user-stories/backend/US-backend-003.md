# US-backend-003: Seed y lectura de ranking con smoke validation (local/AWS)

## Metadatos
- **ID:** US-backend-003
- **Título:** Seed y lectura de ranking con smoke validation (local/AWS)
- **Tipo:** feature
- **Prioridad:** Alta
- **Estimación:** M

## Historia
- **Como** desarrollador backend del proyecto
- **Quiero** scripts de seed y lectura del ranking que funcionen en DynamoDB Local y en AWS por perfil
- **Para** validar rápido el contrato de datos y detectar regresiones sin exponer secretos

## Contexto
Existen `tools/dynamodb/seed-score.mjs` y `tools/dynamodb/read-scores.mjs`. Ambos usan `RANKING_MODE`, `RANKING_TABLE`, `AWS_REGION`, `DYNAMODB_ENDPOINT` y `AWS_PROFILE`. El ranking es singleplayer por ahora y el frontend consume un contrato compatible con `src/services/ranking/ranking-client.ts`.

Se necesita una validación tipo "smoke" reproducible para ambos modos: local (contenedor `dynamodb-local` de `docker-compose.tools.yml`) y AWS (perfil `~/.aws`, por defecto `cafe-dash-dev`).

## Criterios de aceptación
- [x] `node tools/dynamodb/seed-score.mjs` inserta un perfil y una run válidos en la tabla configurada, respetando el esquema (`PLAYER#...`, `PROFILE`, `RUN#...`, `LB#v1`, `gsi1sk`).
- [x] `node tools/dynamodb/read-scores.mjs` devuelve el top N (default 10) ordenado por score desc usando `GSI1` y muestra salida legible (tabla/JSON resumido).
- [x] Ambos scripts soportan `RANKING_MODE=local` y `RANKING_MODE=aws` sin cambios de código, solo por variables de entorno.
- [x] En modo `local` funcionan contra `http://localhost:8000` (o endpoint configurado) con DynamoDB Local levantado por `docker-compose.tools.yml`.
- [x] En modo `aws` usan `AWS_PROFILE` (default `cafe-dash-dev`) y `AWS_REGION` sin hardcodear credenciales.
- [x] Los logs no exponen secretos ni contenido de `~/.aws`; solo muestran datos no sensibles (tabla, modo, región/endpoint, ids de prueba, score).
- [x] Se documenta un flujo de smoke validation manual (crear tabla -> seed -> read) para local y AWS en `README.md` o en la propia US.
- [x] El seed permite parametrizar datos mínimos por env (`SEED_NAME`, `SEED_SCORE`, opcionalmente IDs) para pruebas repetibles.

## Tareas técnicas
- [x] Revisar `tools/dynamodb/seed-score.mjs` para asegurar consistencia con `src/services/ranking/ranking-model.ts` (padding score, `displayNameNorm`, `schemaVersion`).
- [x] Revisar `tools/dynamodb/read-scores.mjs` para manejo de tabla vacía y errores de conexión/permisos con mensajes claros.
- [x] Añadir/ajustar guardas de validación de entrada (ej. `LIMIT`, `SEED_SCORE`) para evitar datos corruptos en smoke tests.
- [x] Alinear campos impresos con el contrato de ranking (displayName, score, cafeReached, levelReached, createdAt, runId).
- [x] Documentar comandos de smoke en README (local/AWS) incluyendo prerequisitos (`docker compose --profile local-db up -d`, perfil AWS).

## Sugerencia de rama
- `feature/US-backend-003-ranking-seed-read-smoke`

## Dependencias / Notas
- Depende de US-backend-002 (tabla creada e idempotente).
- Usa `docker-compose.tools.yml`, `.env.example`, `tools/dynamodb/*.mjs`.
- No debe incluir autenticación Google ni cambios de UI; solo backend/tooling de ranking.

## Implementación y validación
- Contrato compartido en `tools/dynamodb/ranking-contract.mjs` (espejo de `ranking-model.ts`, verificado por test de paridad) y configuración/errores seguros en `tools/dynamodb/config.mjs`.
- `SEED_*`, `LIMIT` y `OUTPUT` se validan antes de abrir la conexión; la tabla vacía es un resultado informativo (exit 0), no un error.
- Smoke local ejecutado contra DynamoDB Local (`amazon/dynamodb-local`, puerto 8000, vía `docker-compose.tools.yml` en modo `-inMemory`): `create-table` (idempotente) → dos seeds (`1337` y `4200`) → `read` en tabla y JSON (orden `4200`, `1337`). También verificado desde Node en host y desde el contenedor `tools`.
- Caminos negativos verificados: tabla vacía (mensaje informativo, exit 0), endpoint caído (mensaje de conexión, exit 1), `SEED_SCORE=1e3` y `LIMIT=0` (rechazados antes de conectar, exit 1).
- `docker-compose.tools.yml`: `dynamodb-local` pasa a `-inMemory` sin volumen; el bind mount anterior creaba un directorio root-owned que el uid 1000 de la imagen no podía escribir.
- Smoke AWS **no ejecutado** desde el agente: requiere el perfil real `~/.aws`; los comandos quedan documentados en `README.md`.
- Validación estática: `node --check` en los cuatro scripts, `yarn typecheck`, `yarn build` y `yarn test` (28 tests).
