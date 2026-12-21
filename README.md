# Latte Run

*Incremental Game* · Juego web (español) inspirado en *Diner Dash 2*, ambientado en una cafetería satírica "aesthetic" que escala a PCs/consolas.  
**Estado:** intro 3D con música + Café 1 · Nivel 1 jugable (MVP).
Créditos de assets (CC0 / CC BY): ver `public/assets/CREDITS.md`.

## Stack (Hito 1)
- Vite + TypeScript
- Three.js (renderer placeholder; pipeline HD pixel en Hito 3)
- AWS SDK v3 (DynamoDB) para ranking
- Yarn

## Requisitos
- Node.js LTS + Yarn (o Docker, ver abajo)
- Credenciales AWS configuradas en `~/.aws` (perfil dedicado)

> No se exponen secretos en el repo. Usa `~/.aws/credentials` y `~/.aws/config`.

## Configuración
1. Copiar variables:
   ```bash
   cp .env.example .env
   ```
2. Ajustar (si hace falta):
   - `AWS_PROFILE=cafe-dash-dev`
   - `AWS_REGION=us-east-1`
   - `AWS_SDK_LOAD_CONFIG=1`
   - `RANKING_MODE=aws` (o `local`)
   - `RANKING_TABLE=cafe-dash-ranking`

## Ejecutar (local, con Node/Yarn)
```bash
yarn install
yarn dev
```

Build de validación:
```bash
yarn build
```

## Ejecutar con Docker (sin Node en host)
```bash
docker compose -f docker-compose.tools.yml --profile tools run --rm tools sh -lc "yarn install && yarn build"
docker compose -f docker-compose.tools.yml --profile tools run --rm --service-ports tools sh -lc "yarn install && yarn dev --host 0.0.0.0"
```

## DynamoDB (contrato de ranking)
Tabla: `cafe-dash-ranking` (configurable por `RANKING_TABLE`)

- **PK (`pk`, S):** `PLAYER#<playerId>`
- **SK (`sk`, S):** `PROFILE` | `RUN#<createdAt>#<runId>`
- **GSI1:** `gsi1pk` (S) = `LB#v1`, `gsi1sk` (S) = `SCORE#<invScore>#<createdAt>#<runId>`
  - Permite top global ordenado por score desc (invScore asc)
- **Billing mode:** `PAY_PER_REQUEST`
- **Proyección GSI1:** `INCLUDE` (`playerId`, `displayName`, `score`, `cafeReached`, `levelReached`, `createdAt`, `runId`, `schemaVersion`)

Variables soportadas por scripts DynamoDB (`create-table`, `seed-score`, `read-scores`):
- `RANKING_MODE=aws|local` (default: `aws`)
- `AWS_PROFILE` (default: `cafe-dash-dev`, usado en modo `aws` con `~/.aws`)
- `AWS_REGION` o `AWS_DEFAULT_REGION` (default: `us-east-1`)
- `RANKING_TABLE` (default: `cafe-dash-ranking`)
- `DYNAMODB_ENDPOINT` (solo relevante en `local`; default: `http://localhost:8000`)

Variables de los smoke tests:
- `SEED_NAME` (default `BaristaDePrueba`), `SEED_SCORE` (default `1337`, entero `0..9999999999`)
- `SEED_PLAYER_ID` / `SEED_RUN_ID` (defaults `p_<uuid>` / `r_<uuid>`), `SEED_CREATED_AT` (ISO 8601, default `now`)
- `SEED_CAFE_REACHED` (`1..4`), `SEED_LEVEL_REACHED` (`1..5`), `SEED_DURATION_MS` (`0..3600000`)
- `LIMIT` (default `10`, entero `1..100`), `OUTPUT=table|json` (default `table`) para `read-scores.mjs`

Notas:
- `create-table.mjs` es **idempotente**: si la tabla ya existe, termina con exit code 0 y muestra estado actual (sin recrearla).
- Los scripts validan todas las variables antes de conectar y fallan con un mensaje claro (no escriben items corruptos).
- `seed-score.mjs` usa el mismo contrato que `src/services/ranking/ranking-model.ts`: `schemaVersion=1`, `displayNameNorm`, score con padding de 10 dígitos y `gsi1sk=SCORE#<invScore>#<createdAt>#<runId>`.
- `read-scores.mjs` consulta `GSI1` con `ScanIndexForward=true` (score desc) y muestra `rank`, `playerId`, `displayName`, `score`, `cafeReached`, `levelReached`, `createdAt`, `runId`.
- Los logs muestran solo modo/tabla/región/endpoint o perfil e ids de prueba: **nunca** secretos ni contenido de `~/.aws`.

### Crear tabla (AWS real, usa perfil de ~/.aws)
```bash
export AWS_PROFILE=cafe-dash-dev
export AWS_SDK_LOAD_CONFIG=1
export RANKING_MODE=aws
export AWS_REGION=us-east-1
export RANKING_TABLE=cafe-dash-ranking
node tools/dynamodb/create-table.mjs
```

### Seed + lectura de prueba (AWS real)
```bash
export AWS_PROFILE=cafe-dash-dev
export AWS_SDK_LOAD_CONFIG=1
export RANKING_MODE=aws
export AWS_REGION=us-east-1
export RANKING_TABLE=cafe-dash-ranking
node tools/dynamodb/seed-score.mjs
node tools/dynamodb/read-scores.mjs
```

### Modo local (DynamoDB Local)
```bash
docker compose -f docker-compose.tools.yml --profile local-db up -d
export RANKING_MODE=local
export AWS_REGION=us-east-1
export DYNAMODB_ENDPOINT=http://localhost:8000
export RANKING_TABLE=cafe-dash-ranking
node tools/dynamodb/create-table.mjs
node tools/dynamodb/seed-score.mjs
node tools/dynamodb/read-scores.mjs
```

## Smoke validation de ranking (US-backend-003)

Flujo reproducible **crear tabla → seed → read**. No necesita AWS real para validar el contrato.

### Local (Docker)

Prerrequisitos: Docker con el daemon corriendo (baja `amazon/dynamodb-local` la primera vez) y `yarn install`.

```bash
# 1) Levantar DynamoDB Local (perfil "local-db" de docker-compose.tools.yml)
docker compose -f docker-compose.tools.yml --profile local-db up -d

# 2) Configurar SOLO por entorno (mismo código que en AWS)
export RANKING_MODE=local
export RANKING_TABLE=cafe-dash-ranking
export AWS_REGION=us-east-1
export DYNAMODB_ENDPOINT=http://localhost:8000

# 3) Crear tabla (idempotente), sembrar y leer el top 10
node tools/dynamodb/create-table.mjs
SEED_NAME='Barista Smoke' SEED_SCORE=1337 node tools/dynamodb/seed-score.mjs
LIMIT=10 node tools/dynamodb/read-scores.mjs

# Salida JSON resumida (útil para CI)
OUTPUT=json LIMIT=5 node tools/dynamodb/read-scores.mjs

# 4) Bajar el contenedor cuando termines
docker compose -f docker-compose.tools.yml --profile local-db down
```

> El servicio `dynamodb-local` corre con `-inMemory`: los datos se pierden al bajar el contenedor,
> que es lo esperado para un smoke test (y evita problemas de permisos con volúmenes).

Si Node no está en el host, el mismo flujo corre dentro del contenedor `tools` (levantar también `--profile tools`; ahí el endpoint default es `http://dynamodb-local:8000`):

```bash
docker compose -f docker-compose.tools.yml --profile local-db --profile tools up -d
# El endpoint dentro de la red de compose es http://dynamodb-local:8000
docker compose -f docker-compose.tools.yml --profile tools run --rm \
  -e RANKING_MODE=local -e RANKING_TABLE=cafe-dash-ranking -e AWS_REGION=us-east-1 \
  -e DYNAMODB_ENDPOINT=http://dynamodb-local:8000 \
  tools node tools/dynamodb/create-table.mjs
docker compose -f docker-compose.tools.yml --profile tools run --rm \
  -e RANKING_MODE=local -e RANKING_TABLE=cafe-dash-ranking -e AWS_REGION=us-east-1 \
  -e DYNAMODB_ENDPOINT=http://dynamodb-local:8000 \
  -e SEED_NAME='Barista Smoke' -e SEED_SCORE=1337 \
  tools node tools/dynamodb/seed-score.mjs
docker compose -f docker-compose.tools.yml --profile tools run --rm \
  -e RANKING_MODE=local -e RANKING_TABLE=cafe-dash-ranking -e AWS_REGION=us-east-1 \
  -e DYNAMODB_ENDPOINT=http://dynamodb-local:8000 \
  tools node tools/dynamodb/read-scores.mjs
```

### AWS (perfil de `~/.aws`)

Prerrequisitos: `~/.aws/credentials` y `~/.aws/config` con el perfil (default `cafe-dash-dev`) y permisos `dynamodb:DescribeTable/CreateTable/PutItem/Query` sobre la tabla.

```bash
export RANKING_MODE=aws
export AWS_PROFILE=cafe-dash-dev
export AWS_SDK_LOAD_CONFIG=1
export AWS_REGION=us-east-1
export RANKING_TABLE=cafe-dash-ranking

node tools/dynamodb/create-table.mjs
SEED_NAME='Barista Smoke' SEED_SCORE=1337 node tools/dynamodb/seed-score.mjs
LIMIT=10 node tools/dynamodb/read-scores.mjs
```

### Cómo interpretar la salida

- `Seed OK: PROFILE + RUN escritos.` + JSON con `playerId`/`runId`/`score`: seed correcto.
- `Top N (...)` + tabla ordenada por `score desc` (o JSON con `OUTPUT=json`): lectura correcta vía GSI1.
- `no tiene runs en LB#v1 (top vacío)`: la tabla existe pero no hay runs; corré el seed con el mismo `RANKING_MODE`.
- `no se pudo conectar con DynamoDB`: en local, revisá que el contenedor esté arriba y `DYNAMODB_ENDPOINT`; en AWS, red/región/endpoint.
- `no se encontró la tabla`: corré `create-table.mjs` con la misma tabla/modo.
- `no se encontró GSI1` / `permisos insuficientes` / `no se pudieron resolver credenciales`: revisá el contrato de la tabla, la política IAM o `AWS_PROFILE`.

Los mensajes nunca incluyen claves ni el contenido de `~/.aws`.

## Flujo actual (Hito 1)
- Intro/cinemática simple
- Ingreso de nombre para ranking
- Simulación corta de turno (placeholder del Hito 2)
- Envío de score y lectura de top ranking (DynamoDB / fallback local)

## Estructura
Ver árbol en `doc1.md` y carpetas `src/`, `tools/`, `skills/`.

## Notas de seguridad / alcance
- El cliente usa credenciales del perfil local solo para desarrollo MVP.
- El contrato deja listo el paso a API + auth Google en v2 (no enviar credenciales al navegador en producción).

## Releases automáticos (release-please)
- Los merges a `main` disparan el workflow `.github/workflows/release-please.yml`.
- El flujo usa [Conventional Commits](https://www.conventionalcommits.org/) para calcular el bump semver y actualizar `CHANGELOG.md`.
- `release-please` abre/actualiza un Release PR; al mergear ese PR se crea el tag `vX.Y.Z` y el GitHub Release correspondiente.
- El bootstrap está alineado a `package.json`/manifest en `0.1.0` (tag inicial `v0.1.0` ya existente en el repo).
- No se usan secretos propios: el workflow usa el `GITHUB_TOKEN` provisto por GitHub Actions.
