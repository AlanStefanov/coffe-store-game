# US-backend-002: Endurecer contrato de tabla DynamoDB para ranking

## Metadatos
- **ID:** US-backend-002
- **Título:** Endurecer contrato de tabla DynamoDB para ranking
- **Tipo:** improvement
- **Prioridad:** Alta
- **Estimación:** M

## Historia
- **Como** desarrollador backend del proyecto
- **Quiero** que el script de creación de la tabla DynamoDB sea idempotente y configurable por entorno/perfil
- **Para** provisionar el ranking de forma segura en local y en AWS (`~/.aws`) sin errores manuales

## Contexto
Ya existe `tools/dynamodb/create-table.mjs` con soporte básico para `RANKING_MODE`, `RANKING_TABLE`, `AWS_REGION`, `DYNAMODB_ENDPOINT` y `AWS_PROFILE` (default `cafe-dash-dev`). El contrato esperado está documentado en `doc1.md` y `README.md` (`pk/sk` + `GSI1` con `gsi1pk/gsi1sk`).

Esta historia endurece el contrato operativo para que sea repetible, observable y consistente con los atributos usados por `src/services/ranking/ranking-model.ts` y los scripts `seed-score.mjs` / `read-scores.mjs`.

## Criterios de aceptación
- [ ] `node tools/dynamodb/create-table.mjs` es idempotente: si la tabla existe, termina en éxito (exit code 0) y muestra estado actual sin intentar recrearla.
- [ ] El script soporta de forma explícita `RANKING_MODE=aws|local`, `AWS_PROFILE`, `AWS_REGION` (o `AWS_DEFAULT_REGION`), `RANKING_TABLE` y `DYNAMODB_ENDPOINT` (solo relevante en local).
- [ ] En modo `aws` usa credenciales del perfil (`~/.aws`, via `fromIni`) y no imprime secretos.
- [ ] En modo `local` usa endpoint por defecto `http://localhost:8000` cuando no se define `DYNAMODB_ENDPOINT` y credenciales dummy locales.
- [ ] La tabla creada respeta el contrato: PK `pk` (S), SK `sk` (S), GSI `GSI1` con `gsi1pk` HASH y `gsi1sk` RANGE, `BillingMode PAY_PER_REQUEST`, proyección `INCLUDE` con atributos usados por el ranking.
- [ ] El script valida/expone en logs el nombre de tabla, región y modo (sin datos sensibles) para facilitar troubleshooting.
- [ ] `README.md` y/o `.env.example` quedan consistentes con las variables soportadas y el flujo de creación en AWS/local.

## Tareas técnicas
- [ ] Revisar y ajustar `tools/dynamodb/create-table.mjs` para manejo idempotente y mensajes de salida claros.
- [ ] Asegurar validación básica de variables (ej. modo inválido) con errores legibles.
- [ ] Confirmar que el esquema de `CreateTableCommand` coincide con `src/services/ranking/ranking-model.ts` (`LEADERBOARD_PK`, `gsi1sk`).
- [ ] Verificar compatibilidad con `docker-compose.tools.yml` (servicio `dynamodb-local`) y perfil AWS local (`cafe-dash-dev` por defecto).
- [ ] Actualizar documentación de uso en `README.md` (comandos `aws` y `local`) y notas de seguridad.

## Sugerencia de rama
- `feature/US-backend-002-dynamodb-table-contract`

## Dependencias / Notas
- Depende del contrato definido en `doc1.md` y de `.env.example`.
- Relacionada con US-backend-003 (seed/read smoke validation), que usará esta tabla.
- No debe incluir credenciales ni modificar frontend.