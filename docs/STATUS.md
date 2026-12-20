# Status de User Stories

Tablero simple para seguimiento de US.  
Convención de estados: `⬜ Todo` | `🟡 In Progress` | `✅ Done` | `⛔ Blocked`.

> Regla: cuando un agente tome una US, la marca como `🟡 In Progress` en su PR/rama y la pasa a `✅ Done` al mergear a `main`.

## Backend

| US | Título | Estado | Responsable | Rama | PR | Notas |
|---|---|---|---|---|---|---|
| US-backend-001 | Bootstrap de releases automáticos con release-please | 🟡 In Progress | Agente Backend 1 (loop 1) | `chore/US-backend-001-release-please` | https://github.com/AlanStefanov/coffe-store-game/pull/new/chore/US-backend-001-release-please | Commit `03f6d95` pusheado |
| US-backend-002 | Endurecer contrato de tabla DynamoDB para ranking | 🟡 In Progress | Agente Backend 2 (loop 1) | `feature/US-backend-002-dynamodb-contract` | https://github.com/AlanStefanov/coffe-store-game/pull/new/feature/US-backend-002-dynamodb-contract | Commit `3f054eb` pusheado |
| US-backend-003 | Seed y lectura de ranking con smoke validation (local/AWS) | ⬜ Todo | - | - | - |  |
| US-backend-004 | Contrato API-ready del servicio de ranking con validación e idempotencia | 🟡 In Progress | Agente Backend 1 (loop 2) | `feature/US-backend-004-ranking-service-contract` | - | Worktree temporal |
| US-backend-005 | Esquema y migración versionada de guardado local/perfil | ⬜ Todo | - | - | - |  |
| US-backend-006 | CI en PR para build y typecheck | 🟡 In Progress | Agente Backend 2 (loop 2) | `chore/US-backend-006-ci-build-typecheck` | - | Worktree temporal |

## Frontend

| US | Título | Estado | Responsable | Rama | PR | Notas |
|---|---|---|---|---|---|---|
| US-frontend-001 | Shell/UI base y navegación de escenas | 🟡 In Progress | Agente Frontend 1 (loop 1) | `feature/US-frontend-001-shell-navigation` | https://github.com/AlanStefanov/coffe-store-game/pull/new/feature/US-frontend-001-shell-navigation | Commit `6848ca2` pusheado |
| US-frontend-002 | Ingreso de nombre con validación y persistencia local | 🟡 In Progress | Agente Frontend 2 (loop 1) | `feature/US-frontend-002-name-entry-validation` | https://github.com/AlanStefanov/coffe-store-game/pull/new/feature/US-frontend-002-name-entry-validation | Commit `d65be0c` pusheado |
| US-frontend-003 | HUD y pantalla de resultados con feedback claro en español | 🟡 In Progress | Agente Frontend 1 (loop 2) | `improvement/US-frontend-003-hud-results-feedback` | - | Worktree temporal |
| US-frontend-004 | Core loop jugable Café 1 Nivel 1 | ⬜ Todo | - | - | - |  |
| US-frontend-005 | Integración de ranking en UI (top, envío y errores) | ⬜ Todo | - | - | - |  |
| US-frontend-006 | Pipeline base de render HD pixel (Three.js + fallback) | 🟡 In Progress | Agente Frontend 2 (loop 2) | `feature/US-frontend-006-render-hd-pixel-pipeline` | - | Worktree temporal |
| US-frontend-007 | Datos declarativos de campaña 4x5 y selector de niveles | ⬜ Todo | - | - | - |  |
| US-frontend-008 | Accesibilidad/UX polish (teclado, español, responsive) | ⬜ Todo | - | - | - |  |

## En progreso ahora

- US-backend-004 (Agente Backend 1, loop 2) — `feature/US-backend-004-ranking-service-contract`
- US-backend-006 (Agente Backend 2, loop 2) — `chore/US-backend-006-ci-build-typecheck`
- US-frontend-003 (Agente Frontend 1, loop 2) — `improvement/US-frontend-003-hud-results-feedback`
- US-frontend-006 (Agente Frontend 2, loop 2) — `feature/US-frontend-006-render-hd-pixel-pipeline`
- Review (Agente Reviewer, loop 2) — revisión de PRs/ramas del loop 1
