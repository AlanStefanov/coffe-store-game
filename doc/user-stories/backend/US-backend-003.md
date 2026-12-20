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
- [ ] `node tools/dynamodb/seed-score.mjs` inserta un perfil y una run válidos en la tabla configurada, respetando el esquema (`PLAYER#...`, `PROFILE`, `RUN#...`, `LB#v1`, `gsi1sk`).
- [ ] `node tools/dynamodb/read-scores.mjs` devuelve el top N (default 10) ordenado por score desc usando `GSI1` y muestra salida legible (tabla/JSON resumido).
- [ ] Ambos scripts soportan `RANKING_MODE=local` y `RANKING_MODE=aws` sin cambios de código, solo por variables de entorno.
- [ ] En modo `local` funcionan contra `http://localhost:8000` (o endpoint configurado) con DynamoDB Local levantado por `docker-compose.tools.yml`.
- [ ] En modo `aws` usan `AWS_PROFILE` (default `cafe-dash-dev`) y `AWS_REGION` sin hardcodear credenciales.
- [ ] Los logs no exponen secretos ni contenido de `~/.aws`; solo muestran datos no sensibles (tabla, modo, región/endpoint, ids de prueba, score).
- [ ] Se documenta un flujo de smoke validation manual (crear tabla -> seed -> read) para local y AWS en `README.md` o en la propia US.
- [ ] El seed permite parametrizar datos mínimos por env (`SEED_NAME`, `SEED_SCORE`, opcionalmente IDs) para pruebas repetibles.

## Tareas técnicas
- [ ] Revisar `tools/dynamodb/seed-score.mjs` para asegurar consistencia con `src/services/ranking/ranking-model.ts` (padding score, `displayNameNorm`, `schemaVersion`).
- [ ] Revisar `tools/dynamodb/read-scores.mjs` para manejo de tabla vacía y errores de conexión/permisos con mensajes claros.
- [ ] Añadir/ajustar guardas de validación de entrada (ej. `LIMIT`, `SEED_SCORE`) para evitar datos corruptos en smoke tests.
- [ ] Alinear campos impresos con el contrato de ranking (displayName, score, cafeReached, levelReached, createdAt, runId).
- [ ] Documentar comandos de smoke en README (local/AWS) incluyendo prerequisitos (`docker compose --profile local-db up -d`, perfil AWS).

## Sugerencia de rama
- `feature/US-backend-003-ranking-seed-read-smoke`

## Dependencias / Notas
- Depende de US-backend-002 (tabla creada e idempotente).
- Usa `docker-compose.tools.yml`, `.env.example`, `tools/dynamodb/*.mjs`.
- No debe incluir autenticación Google ni cambios de UI; solo backend/tooling de ranking.