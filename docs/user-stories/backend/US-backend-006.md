# US-backend-006: CI en PR para build y typecheck

## Metadatos
- **ID:** US-backend-006
- **Título:** CI en PR para build y typecheck
- **Tipo:** chore
- **Prioridad:** Alta
- **Estimación:** S

## Historia
- **Como** mantenedor del proyecto
- **Quiero** que cada Pull Request ejecute validaciones automáticas de build y tipos
- **Para** evitar merges rotos en el flujo de ranking/backend y mantener el esqueleto desplegable

## Contexto
El proyecto usa Vite + TypeScript (`package.json` scripts: `build`, `test`). Actualmente no hay workflows en `.github/workflows/` (la carpeta `.github/` existe pero está vacía). La validación mínima requerida por el Hito 1 incluye build limpio; además conviene agregar `typecheck` explícito para detectar errores TS aunque el build cambie.

Esta US crea la base de CI para PRs y deja el repo listo para que el workflow de release (US-backend-001) se apoye en merges más seguros.

## Criterios de aceptación
- [ ] Existe un workflow en `.github/workflows/ci.yml` que se ejecuta en `pull_request` (y opcionalmente en `push` a `main`).
- [ ] El workflow usa una versión LTS de Node compatible con el proyecto y configura Yarn (cache habilitado si aplica).
- [ ] El workflow instala dependencias de forma reproducible (`yarn install --frozen-lockfile` o equivalente según el lockfile).
- [ ] El workflow ejecuta `yarn build` y falla si el build falla.
- [ ] El workflow ejecuta un chequeo de tipos (`yarn typecheck` o `tsc --noEmit`) y falla ante errores TS.
- [ ] Si no existe script `typecheck` en `package.json`, la US incluye su incorporación como tarea técnica explícita.
- [ ] El workflow no requiere secretos AWS ni acceso a `~/.aws`; no ejecuta comandos contra DynamoDB real.
- [ ] Los nombres de jobs/steps son claros para usarlos como checks de PR.

## Tareas técnicas
- [ ] Crear `.github/workflows/ci.yml` con job de validación (`build-and-typecheck` o nombre equivalente).
- [ ] Definir pasos: checkout, setup-node, setup/yarn cache, install, typecheck, build.
- [ ] Agregar script `typecheck` en `package.json` (`tsc --noEmit`) si falta.
- [ ] Confirmar que `yarn build` sigue siendo la validación de empaquetado del proyecto.
- [ ] (Opcional) incluir `yarn test` en un step separado cuando existan tests estables; si se agrega, documentarlo en la US/PR.
- [ ] Verificar que el workflow corre en PR sin secretos y con permisos mínimos (solo `contents: read`).

## Sugerencia de rama
- `chore/US-backend-006-ci-build-typecheck`

## Dependencias / Notas
- Complementa US-backend-001 (release-please) y reduce riesgo en merges a `main`.
- Debe considerar que hay tooling Node/DynamoDB en `tools/dynamodb/`; los checks deben cubrir al menos el código TS del proyecto.
- No modifica lógica de juego frontend más allá de ajustes mínimos de tooling si fueran necesarios.