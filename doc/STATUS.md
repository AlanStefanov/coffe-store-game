# Status de User Stories

Tablero simple para seguimiento de US.  
Convención de estados: `⬜ Todo` | `🟡 In Progress` | `✅ Done` | `⛔ Blocked`.

> Regla: cuando un agente tome una US, la marca como `🟡 In Progress` en su PR/rama y la pasa a `✅ Done` al mergear a `main`.

## Backend

| US | Título | Estado | Responsable | Rama | PR | Notas |
|---|---|---|---|---|---|---|
| US-backend-001 | Bootstrap de releases automáticos con release-please | 🟡 In Progress | Agente Backend 1 | `chore/US-backend-001-release-please` | - | Commit `03f6d95` listo en worktree; falta push/PR |
| US-backend-002 | Endurecer contrato de tabla DynamoDB para ranking | 🟡 In Progress | Agente Backend 2 | `feature/US-backend-002-dynamodb-contract` | - | Commit `3f054eb` listo en worktree; falta push/PR |
| US-backend-003 | Seed y lectura de ranking con smoke validation (local/AWS) | ⬜ Todo | - | - | - |  |
| US-backend-004 | Contrato API-ready del servicio de ranking con validación e idempotencia | ⬜ Todo | - | - | - |  |
| US-backend-005 | Esquema y migración versionada de guardado local/perfil | ⬜ Todo | - | - | - |  |
| US-backend-006 | CI en PR para build y typecheck | ⬜ Todo | - | - | - |  |

## Frontend

| US | Título | Estado | Responsable | Rama | PR | Notas |
|---|---|---|---|---|---|---|
| US-frontend-001 | Shell/UI base y navegación de escenas | 🟡 In Progress | Agente Frontend 1 | `feature/US-frontend-001-shell-navigation` | - | Commit `6848ca2` listo en worktree; falta push/PR |
| US-frontend-002 | Ingreso de nombre con validación y persistencia local | 🟡 In Progress | Agente Frontend 2 | `feature/US-frontend-002-name-entry-validation` | - | Commit `d65be0c` listo en worktree; falta push/PR |
| US-frontend-003 | HUD y pantalla de resultados con feedback claro en español | ⬜ Todo | - | - | - |  |
| US-frontend-004 | Core loop jugable Café 1 Nivel 1 | ⬜ Todo | - | - | - |  |
| US-frontend-005 | Integración de ranking en UI (top, envío y errores) | ⬜ Todo | - | - | - |  |
| US-frontend-006 | Pipeline base de render HD pixel (Three.js + fallback) | ⬜ Todo | - | - | - |  |
| US-frontend-007 | Datos declarativos de campaña 4x5 y selector de niveles | ⬜ Todo | - | - | - |  |
| US-frontend-008 | Accesibilidad/UX polish (teclado, español, responsive) | ⬜ Todo | - | - | - |  |

## En progreso ahora

- US-backend-001 (Agente Backend 1) — `chore/US-backend-001-release-please` (commit listo, pendiente PR)
- US-backend-002 (Agente Backend 2) — `feature/US-backend-002-dynamodb-contract` (commit listo, pendiente PR)
- US-frontend-001 (Agente Frontend 1) — `feature/US-frontend-001-shell-navigation` (commit listo, pendiente PR)
- US-frontend-002 (Agente Frontend 2) — `feature/US-frontend-002-name-entry-validation` (commit listo, pendiente PR)
