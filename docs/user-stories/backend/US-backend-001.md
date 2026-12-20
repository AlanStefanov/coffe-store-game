# US-backend-001: Bootstrap de releases automáticos con release-please

## Metadatos
- **ID:** US-backend-001
- **Título:** Bootstrap de releases automáticos con release-please
- **Tipo:** chore
- **Prioridad:** Alta
- **Estimación:** M

## Historia
- **Como** mantenedor del proyecto
- **Quiero** automatizar versionado, changelog y tags al mergear PRs a `main`
- **Para** tener releases reproducibles del juego y del contrato de ranking sin versionado manual

## Contexto
El repo aún no tiene workflows en `.github/workflows/` (actualmente la carpeta `.github/` no contiene `workflows/ci.yml` ni workflows de release). El proyecto ya tiene `package.json` (versión inicial del paquete), `README.md` y herramientas de ranking en `tools/dynamodb/`. Esta historia define el bootstrap de releases para que el flujo de backend/ranking evolucione con semver.

Se usará **release-please** (GitHub Action oficial) o equivalente compatible, con convención de commits convencional ( Conventional Commits ) para calcular bump semver.

## Criterios de aceptación
- [ ] Existe un workflow de GitHub Actions en `.github/workflows/release-please.yml` que se ejecuta en `push` a `main` (y `workflow_dispatch` opcional para pruebas manuales).
- [ ] El workflow usa `googleapis/release-please-action` (o equivalente documentado) con permisos mínimos necesarios (`contents: write`, `pull-requests: write`).
- [ ] Existen archivos de configuración de release-please en la raíz (por ejemplo `release-please-config.json` y `.release-please-manifest.json`) alineados al paquete Node del repo (`package.json`).
- [ ] La configuración define generación de changelog (por ejemplo `CHANGELOG.md`) y estrategia de release para proyecto `node`.
- [ ] El bootstrap establece que el primer release creado por esta configuración genere el tag `v0.1.0` (manifest/config inicial coherente con la versión actual del proyecto; si se requiere ajuste de versión, queda documentado en la propia US/PR).
- [ ] El workflow crea/actualiza un Release PR automático; al mergearlo se crea tag y GitHub Release con notas/changelog.
- [ ] La documentación en `README.md` (o nota en la US/PR) indica el flujo esperado: commits convencionales -> Release PR -> tag semver.
- [ ] No se exponen secretos; el flujo usa `GITHUB_TOKEN` provisto por Actions.

## Tareas técnicas
- [ ] Crear `.github/workflows/release-please.yml` con trigger `push` a `main` y permisos declarados.
- [ ] Crear `release-please-config.json` con `release-type: node`, `package-name`/path raíz y configuración de changelog.
- [ ] Crear `.release-please-manifest.json` con la versión bootstrap (`0.1.0`) para el paquete raíz (`"."`).
- [ ] Verificar alineación entre versión de `package.json` y manifest de release-please; ajustar solo si es necesario para que el primer tag sea `v0.1.0`.
- [ ] (Opcional recomendado) Agregar `CHANGELOG.md` inicial vacío o con encabezado compatible.
- [ ] Documentar en `README.md` la convención de commits y el comportamiento del release automático.

## Sugerencia de rama
- `chore/US-backend-001-release-please-bootstrap`

## Dependencias / Notas
- Sin dependencias de código funcional del juego.
- Coordinar con US-backend-006 para que los checks de PR existan antes de depender de merges a `main`.
- El release automático debe cubrir cambios de backend/ranking y también futuros cambios del juego, pero esta US no modifica frontend.
- Referencias: `package.json`, `README.md`, `.github/`.
