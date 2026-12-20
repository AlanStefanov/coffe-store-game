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

Notas:
- `create-table.mjs` es **idempotente**: si la tabla ya existe, termina con exit code 0 y muestra estado actual (sin recrearla).
- Los scripts loguean modo/tabla/región/endpoint o perfil (sin secretos ni credenciales).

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
