# AGENTS.md — Guía de trabajo para agentes (IA/usuario)

## Propósito
Este documento define cómo trabajan los agentes (humanos o IA) en este repositorio: roles, flujo de historias de usuario, convenciones de ramas/commits/PRs, versionado y criterios de calidad.

**Contexto de producto:** antes de implementar, leer [`../doc1.md`](../doc1.md) (concepto del juego, alcance MVP/campaña, stack y restricciones). Este `AGENTS.md` regula *cómo* trabajamos; `doc1.md` define *qué* estamos construyendo.

## Modelo de equipo (3 roles)

### 1) Orchestrator
- Prioriza el backlog y descompone trabajo en historias de usuario (US) pequeñas y verificables.
- Decide el alcance de cada sprint/hito y resuelve ambigüedades de producto (alineado con `doc1.md`).
- Asigna/valida la toma de US, revisa PRs, y cuida coherencia entre frontend, backend/ranking y assets.
- Define criterios de aceptación y confirma el Definition of Done.

### 2) Backend Agent
- Responsable de lógica/datos de soporte: integración con DynamoDB/ranking, contratos de datos, configuración AWS/entorno, scripts y tooling de backend cuando aplique.
- Mantiene compatibilidad del contrato de puntuaciones y la seguridad de credenciales/configuración.
- Implementa US ubicadas en `doc/user-stories/backend/`.
- No expone secretos; usa perfil/config local (`~/.aws`) y variables de entorno.

### 3) Frontend Agent
- Responsable de gameplay/UI en el cliente web (Vite + TypeScript + Three.js/pixel-art pipeline según `doc1.md`).
- Implementa HUD, flujo de pantallas, loop de juego, render, input y experiencia de usuario.
- Implementa US ubicadas en `doc/user-stories/frontend/`.
- Asegura que el build pase y que los cambios sean jugables/verificables.

> Un mismo colaborador puede usar distintos roles, pero el PR/US debe declarar claramente el rol principal y el alcance.

## Flujo de User Stories (US)

### Ubicación y nomenclatura
- Backend: `doc/user-stories/backend/US-backend-XXX.md`
- Frontend: `doc/user-stories/frontend/US-frontend-XXX.md`
- Formato de nombre: `US-backend-(numero)` / `US-frontend-(numero)`, con **3 dígitos zero-padded** (`001`, `002`, ...).
- Ejemplos: `US-backend-001.md`, `US-frontend-003.md`.

### Contenido mínimo de una US
Cada archivo de US debe incluir (plantilla sugerida):
- **ID / Título**
- **Contexto** (link a sección relevante de `doc1.md` si aplica)
- **Descripción / valor**
- **Criterios de aceptación** (checklist)
- **Fuera de alcance**
- **Notas técnicas** (archivos/áreas esperadas)
- **Dependencias** (si las hay)

### Cómo tomar una US
1. **Revisar** que la US exista y tenga criterios de aceptación claros.
2. **Claim/assign**: el agente se asigna la US (en el tracker/issue correspondiente) o deja comentario de toma para evitar trabajo duplicado. Actualiza el estado de la US (`todo` → `in progress`) si el flujo lo contempla.
3. **Crear rama desde `main` actualizado** (ver convención abajo).
4. Implementar **una US por PR** cuando sea posible. Si hay dependencia fuerte, documentarlo en la PR.
5. Al abrir PR, enlazar la US y marcar criterios cumplidos.

## Loop paralelo recomendado (4 agentes)

Para avanzar rápido sin romper el árbol de trabajo, el Orchestrator puede ejecutar un loop con **4 agentes en paralelo** (2 backend + 2 frontend), cada uno con una US independiente.

### Reglas del loop
- Seleccionar 4 US sin solapamiento fuerte de archivos (2 backend / 2 frontend).
- Actualizar `doc/STATUS.md` antes de empezar: marcar cada US como `🟡 In Progress`, asignar responsable, rama y nota.
- Una rama por US (1 US = 1 PR cuando sea posible).
- No hacer trabajo manual en las ramas de los agentes mientras corren.

### Worktrees temporales (obligatorio en este loop)

Usar `git worktree` para aislar cada rama en un directorio temporal (evita romper el working tree principal y conflictos de cambios locales):

```bash
# desde el repo principal (main actualizado)
git fetch origin
mkdir -p /tmp/csg-worktrees

git worktree add -b <tipo>/US-<area>-<XXX>-<slug> /tmp/csg-worktrees/us-<area>-<xxx> origin/main
# repetir para las 4 US
```

Ejemplo (4 agentes):

```bash
git worktree add -b chore/US-backend-001-release-please /tmp/csg-worktrees/us-backend-001 origin/main
git worktree add -b feature/US-backend-002-dynamodb-contract /tmp/csg-worktrees/us-backend-002 origin/main
git worktree add -b feature/US-frontend-001-shell-navigation /tmp/csg-worktrees/us-frontend-001 origin/main
git worktree add -b feature/US-frontend-002-name-entry-validation /tmp/csg-worktrees/us-frontend-002 origin/main
```

### Ejecución por agente
- Cada agente trabaja **solo** dentro de su worktree/rama asignada.
- Cada agente lee su US, implementa, ejecuta validación (build/typecheck/tests según corresponda) y hace commit convencional.
- El agente no hace merge ni borra ramas; no pisa otros worktrees.

### Cierre del loop (Orchestrator)
1. Revisar commits/resultados de cada worktree.
2. Hacer push de cada rama:
   ```bash
   git -C /tmp/csg-worktrees/us-backend-001 push -u origin <rama>
   # repetir por cada worktree
   ```
3. Abrir PRs a `main` (1 por US) con link a la US y evidencia/validación.
4. Actualizar `doc/STATUS.md` (PR link / estado).
5. Tras merge, borrar ramas remotas/locales y limpiar worktrees:
   ```bash
   git worktree remove /tmp/csg-worktrees/us-backend-001
   # ...
   git worktree prune
   ```

### Notas
- Si una US depende de otra, no va en el mismo loop paralelo salvo coordinación explícita.
- Antes de crear worktrees nuevos, confirmar que no quedan worktrees viejos (`git worktree list`).

## Gitflow (trunk-based simple)

### Regla base
- `main` es la rama estable/integración.
- Flujo: **branch → PR → main**.
- Borrar la rama después del merge.
- No hacer commits directos a `main` salvo bootstrap inicial acordado por el Orchestrator.

### Tipos de rama permitidos
`feature/`, `improvement/`, `fix/`, `hotfix/`, `chore/`, `docs/`.

### Convención de nombre de rama
Formato: `<tipo>/US-<area>-<XXX>-<slug-corto>`

- `<tipo>`: uno de los permitidos.
- `<area>`: `backend` o `frontend` (o `general` solo para tareas no-US justificadas).
- `<XXX>`: número de 3 dígitos.
- `<slug-corto>`: minúsculas, palabras separadas por guiones.

Ejemplos:
- `feature/US-backend-001-dynamodb-ranking-contract`
- `feature/US-frontend-002-hud-timer-combos`
- `fix/US-frontend-003-collision-mesas`
- `docs/US-backend-004-ranking-setup`

Para tareas sin US (excepción, idealmente `chore/` o `docs/`): `chore/release-setup` (explicar motivo en la PR).

## Commits y Pull Requests

### Convención de commits
Usar **Conventional Commits**:
- `feat:` nueva funcionalidad
- `fix:` corrección de bug
- `chore:` mantenimiento/tooling
- `docs:` documentación
- `refactor:` refactor sin cambio funcional
- `test:` pruebas
- `perf:` mejoras de rendimiento
- `ci:` cambios de CI/CD

Ejemplos:
- `feat: add ranking submission to DynamoDB`
- `fix: prevent customer queue overflow`
- `docs: add agents workflow guide`

Recomendación: commits pequeños y atómicos; mensaje en imperativo y claro.

### Convención de PR
- **Título** debe referenciar la US: `[US-backend-001] DynamoDB ranking contract` (o formato equivalente que incluya el ID).
- La PR debe incluir:
  - Link a la US (`doc/user-stories/...`)
  - Resumen de cambios
  - Cómo probar (comandos/pasos)
  - Riesgos / rollback
  - Evidencia (captura/video/log) cuando aplique (especialmente UI/gameplay)
- Mantener PRs enfocadas (idealmente 1 US por PR).
- Merge a `main` solo con revisión/validación del Orchestrator (o revisión cruzada acordada).

## Versionado, release y changelog

### Política
- Se usa **Semantic Versioning (SemVer)**: `MAJOR.MINOR.PATCH`.
- El **primer commit** del proyecto debe crear el tag `v0.1.0`.
- **Cada PR mergeada a `main` debe generar changelog y bump de versión automáticamente** (vía CI), sin bump manual salvo recuperación de incidentes.

### Herramienta recomendada (primaria): `release-please` (GitHub Action)
Se recomienda **`release-please`** por ser simple para trunk-based, automatizar changelog + bump semver + release/tag a partir de Conventional Commits.

**Setup esperado (archivos):**
- `.github/workflows/release-please.yml` — workflow que corre en `push` a `main`.
- `release-please-config.json` — configuración del release (tipo de paquete, changelog sections, etc.).
- `.release-please-manifest.json` — versión actual rastreada por release-please (fuente de verdad del release).
- (Opcional según setup) `.github/release-please.yml` no es necesario si se usa la GitHub Action; preferir la Action explícita en workflow.

**Comportamiento esperado:**
1. Un PR se mergea a `main` con commits Conventional Commits.
2. El workflow de `release-please` se ejecuta automáticamente.
3. `release-please` abre/actualiza un **Release PR** con:
   - bump de versión SemVer calculado por los commits (`feat` => minor, `fix` => patch, breaking change => major; antes de `1.0.0` se puede configurar política de bumps),
   - actualización de `CHANGELOG.md`,
   - actualización del manifest/config según corresponda.
4. Al mergear ese Release PR, `release-please` crea el **tag** y el **GitHub Release**.
5. Resultado: changelog + versión + tag quedan consistentes y automatizados.

> Nota operativa: para que el bump sea correcto, los commits/PRs deben seguir Conventional Commits. Si se usa squash merge, el título del squash debe conservar el formato Conventional Commit y referencia a la US.

**Configuración mínima recomendada para este repo (Node/Vite, single package):**
- `release-type`: `node`
- `package-name`: nombre del paquete (o raíz del repo)
- `include-component-in-tag`: `false` (tag simple `vX.Y.Z`)
- Mantener `CHANGELOG.md` en raíz

### Alternativas (breves)
- **semantic-release**: muy potente, pero más configuración/plugins; típico en flujos 100% automatizados en CI.
- **changesets**: excelente para monorepos/versionado explícito por PR, pero añade fricción manual (archivo de changeset por PR).

Para este proyecto (single repo, trunk-based, equipo pequeño/agentes), `release-please` es la opción más pragmática.

## Definition of Done (DoD) para una US
Una US se considera **Done** cuando:
- [ ] Cumple todos los criterios de aceptación de la US.
- [ ] El cambio está en una rama correcta y la PR referencia la US.
- [ ] Commits siguen Conventional Commits.
- [ ] Build local pasa (`yarn build` o comando equivalente del proyecto).
- [ ] Lint/typecheck/tests relevantes pasan (si existen para el área tocada).
- [ ] No hay regresiones obvias en el flujo afectado (smoke test manual).
- [ ] Para cambios de UI/gameplay: se incluye evidencia visual (captura/video) y pasos de verificación.
- [ ] Para cambios de datos/ranking: se valida el contrato (lectura/escritura) en entorno local o de integración acordado.
- [ ] Documentación actualizada si cambia comportamiento, setup o comandos.
- [ ] Sin secretos ni credenciales en código, logs, commits o PR.
- [ ] PR aprobada y mergeada a `main` (la rama se elimina tras merge).

## Seguridad y manejo de secretos
- **Nunca** commitear secretos, tokens, keys o credenciales.
- Las credenciales AWS deben permanecer en `~/.aws` (perfiles locales). Usar `AWS_PROFILE` / `AWS_SDK_LOAD_CONFIG=1` según corresponda.
- No imprimir variables sensibles en logs ni pegarlas en issues/PRs.
- `.env` reales no se commitean; usar `.env.example` con valores placeholder.
- Antes de abrir PR, revisar diff por si se filtró material sensible (incluyendo dumps, capturas con datos privados o outputs de consola).
